import { OvertimeRequestStatus } from "../../domain/overtime/OvertimeRequest.js";
import { readOvertimeRequest } from "../../domain/overtime/overtimeRules.js";
import { localDay, localParts } from "../../domain/attendance/localTime.js";
import { InvalidStateError, NotFoundError, ValidationError } from "../../domain/errors.js";
import { createKeyedLock } from "../shared/keyedLock.js";
import { OvertimeComputationValidator } from "./OvertimeComputationValidator.js";

const { PENDING, APPROVED, DECLINED } = OvertimeRequestStatus;
const MAX_NOTES = 1000;

const fullName = (employee) => `${employee.first_name} ${employee.last_name}`.trim();

/**
 * Overtime requests: an employee files, changes and withdraws their own while pending; their manager
 * approves or declines, with an optional note. Approving adds the hours to that day's attendance record.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/OvertimeRequestRepository").OvertimeRequestRepository} deps.overtimeRequestRepository
 * @param {import("../../domain/interfaces/OvertimeRequestFeedbackRepository").OvertimeRequestFeedbackRepository} deps.overtimeRequestFeedbackRepository
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {import("../../domain/interfaces/SalaryRateRepository").SalaryRateRepository} deps.salaryRateRepository
 * @param {{findEffective: Function}} [deps.shiftAssignmentRepository] without it no shift is recorded on a request
 * @param {{applyApprovedOvertime: Function}} [deps.attendanceUseCases] without it approval changes no record
 * @param {{createNotification: Function}} [deps.notificationUseCases] optional: tells managers and employees
 * @param {number} [deps.utcOffsetMinutes] the workplace clock
 * @param {() => Date} [deps.now]
 * @param {(work: () => Promise<any>) => Promise<any>} [deps.runInTransaction] keeps the writes of a decision together
 */
export const createOvertimeRequestUseCases = ({
  overtimeRequestRepository,
  overtimeRequestFeedbackRepository,
  employeeRepository,
  salaryRateRepository,
  shiftAssignmentRepository,
  attendanceUseCases,
  notificationUseCases,
  utcOffsetMinutes = 0,
  now = () => new Date(),
  runInTransaction = (work) => work(),
}) => {
  const validator = new OvertimeComputationValidator();
  // Deciding, changing and withdrawing check a request and then write: one at a time for each employee.
  const oneAtATime = createKeyedLock();

  const getOrThrow = async (id) => {
    const request = await overtimeRequestRepository.findById(id);
    if (!request) throw new NotFoundError("Overtime request not found");
    return request;
  };

  const activeEmployee = async (id) => {
    const employee = await employeeRepository.findById(id);
    if (!employee || employee.isActive === false) throw new ValidationError("That employee does not exist");
    return employee;
  };

  /** Someone else's request is reported as not found, so ids cannot be probed. */
  const ownPending = (request, employeeId, action) => {
    if (String(request.employeeId) !== String(employeeId)) throw new NotFoundError("Overtime request not found");
    if (request.isApproved !== PENDING) {
      throw new InvalidStateError(`Only pending requests can be ${action}; this one is ${request.isApproved}`);
    }
  };

  const requireManagerOf = async (request, managerId) => {
    const employee = await employeeRepository.findById(request.employeeId);
    if (!employee || !managerId || employee.managerId !== managerId) throw new NotFoundError("Overtime request not found");
    return employee;
  };

  const cleanNotes = (notes) => {
    if (notes === undefined || notes === null) return "";
    if (typeof notes !== "string" || notes.length > MAX_NOTES) {
      throw new ValidationError(`notes must be text of at most ${MAX_NOTES} characters`);
    }
    return notes.trim();
  };

  const describe = (request) => {
    const clock = (value) => {
      const { minutes } = localParts(value, utcOffsetMinutes);
      return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    };
    return `${request.requestDayOfOvertime}, ${clock(request.startOvertime)} to ${clock(request.endOvertime)}`;
  };

  // The request is already saved by now, so a failure to notify is logged and never an error.
  const notify = async (recipientEmployeeId, title, subtitle, body) => {
    if (!notificationUseCases || !recipientEmployeeId) return;
    try {
      await notificationUseCases.createNotification({ recipientEmployeeId, title, subtitle, body });
    } catch (error) {
      console.error("Could not send an overtime notification", error);
    }
  };

  /** The request's fields, checked, with the shift assignment in force on its day. */
  const fieldsFor = async (employeeId, input) => {
    const fields = readOvertimeRequest(input, { today: localDay(now(), utcOffsetMinutes), utcOffsetMinutes });
    const assignment = shiftAssignmentRepository
      ? await shiftAssignmentRepository.findEffective(employeeId, fields.requestDayOfOvertime)
      : null;
    if (input.shiftScheduleId && input.shiftScheduleId !== assignment?.id) {
      throw new ValidationError("That is not this employee's shift on the requested day");
    }
    return { ...fields, shiftScheduleId: assignment?.id ?? null };
  };

  const withFeedback = async (request) => ({
    ...request,
    feedback: await overtimeRequestFeedbackRepository.findByRequestId(request.id),
  });

  const newestFirst = (a, b) => new Date(b.startOvertime) - new Date(a.startOvertime);

  const addFeedback = async (id, { managerId, notes } = {}) => {
    await requireManagerOf(await getOrThrow(id), managerId);
    const note = cleanNotes(notes);
    if (!note) throw new ValidationError("notes are required");
    return overtimeRequestFeedbackRepository.create({ overtimeRequestId: id, notes: note });
  };

  const decide = async (id, status, { managerId, notes } = {}) => {
    const { employeeId } = await getOrThrow(id);
    return oneAtATime(employeeId, async () => {
      const request = await getOrThrow(id); // as it is now that this has its turn
      const employee = await requireManagerOf(request, managerId);
      if (request.isApproved !== PENDING) throw new InvalidStateError("This request was already decided");
      const note = cleanNotes(notes);

      const decided = await runInTransaction(async () => {
        if (status === APPROVED) {
          const rate = await salaryRateRepository.findEffective(employeeId, request.requestDayOfOvertime);
          validator.validate({ employeeId, request: { ...request, isApproved: APPROVED }, rate });
        }
        const updated = await overtimeRequestRepository.transition(id, PENDING, { isApproved: status, approvedBy: managerId });
        if (!updated) throw new InvalidStateError("This request was already decided");
        if (note) await overtimeRequestFeedbackRepository.create({ overtimeRequestId: id, notes: note });
        if (status === APPROVED) {
          await attendanceUseCases?.applyApprovedOvertime(employeeId, request.requestDayOfOvertime);
        }
        return updated;
      });

      const word = status === APPROVED ? "approved" : "declined";
      const what = describe(decided);
      await notify(employeeId, `Overtime request ${word}`, what, `Your manager ${word} your overtime request for ${what}.${note ? ` Note: ${note}` : ""}`);
      await notify(managerId, `You ${word} an overtime request`, `${fullName(employee)} · ${what}`, `You ${word} ${fullName(employee)}'s overtime request for ${what}.`);
      return withFeedback(decided);
    });
  };

  return {
    /** Files a request. Whatever is sent for the status or the approver, it starts pending with none. */
    async create(input = {}) {
      const employee = await activeEmployee(input.employeeId);
      const request = await overtimeRequestRepository.create({
        ...(await fieldsFor(employee.id, input)),
        employeeId: employee.id,
        approvedBy: null,
        isApproved: PENDING,
      });
      await notify(
        employee.managerId,
        "New overtime request",
        `${fullName(employee)} · ${describe(request)}`,
        `${fullName(employee)} asks for overtime on ${describe(request)}.${request.description ? ` Reason: ${request.description}` : ""}`
      );
      return request;
    },

    async get(id, employeeId) {
      const request = await getOrThrow(id);
      if (String(request.employeeId) !== String(employeeId)) throw new NotFoundError("Overtime request not found");
      return withFeedback(request);
    },

    /** The employee's own requests, newest overtime first, each with its notes. */
    async listForEmployee(employeeId) {
      const requests = await overtimeRequestRepository.findByEmployeeId(employeeId);
      return Promise.all(requests.sort(newestFirst).map(withFeedback));
    },

    /** The requests of those who report to this manager, each with the employee's name. */
    async listForManager(managerId) {
      const reports = await employeeRepository.findByManagerId(managerId);
      const lists = await Promise.all(
        reports.map(async (employee) =>
          (await overtimeRequestRepository.findByEmployeeId(employee.id)).map((request) => ({
            ...request,
            employeeName: fullName(employee),
          }))
        )
      );
      return Promise.all(lists.flat().sort(newestFirst).map(withFeedback));
    },

    async update(id, employeeId, input = {}) {
      return oneAtATime(employeeId, async () => {
        const request = await getOrThrow(id);
        ownPending(request, employeeId, "changed");
        const fields = await fieldsFor(request.employeeId, { ...request, ...input, shiftScheduleId: input.shiftScheduleId });
        const updated = await overtimeRequestRepository.transition(id, PENDING, fields);
        if (!updated) throw new InvalidStateError("This request was already decided");
        return updated;
      });
    },

    async remove(id, employeeId) {
      return oneAtATime(employeeId, async () => {
        const request = await getOrThrow(id);
        ownPending(request, employeeId, "cancelled");
        await overtimeRequestRepository.remove(id);
        const employee = await employeeRepository.findById(request.employeeId);
        await notify(
          employee?.managerId,
          "Overtime request cancelled",
          `${fullName(employee)} · ${describe(request)}`,
          `${fullName(employee)} cancelled the overtime request for ${describe(request)}.`
        );
      });
    },

    addFeedback,
    approve: (id, input) => decide(id, APPROVED, input),
    decline: (id, input) => decide(id, DECLINED, input),
  };
};
