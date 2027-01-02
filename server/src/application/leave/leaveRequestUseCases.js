import { InvalidStateError, NotFoundError, ValidationError } from "../../domain/errors.js";
import { LeaveStatus } from "../../domain/leave/LeaveRequest.js";
import { ApprovalDecision } from "../../domain/leave/LeaveApproval.js";
import { validateLeaveRequest } from "../../domain/leave/leaveRequestRules.js";
import { normalizePageQuery, toPage } from "../../domain/pagination.js";
import { WeekdayLeaveValidator } from "../../domain/leave/WeekdayLeaveValidator.js";
import { createKeyedLock } from "../shared/keyedLock.js";
import { createHourlyRateResolver } from "../attendance/hourlyRate.js";
import { LeaveOverlapValidator } from "./LeaveOverlapValidator.js";
import { HolidayLeaveValidator } from "./HolidayLeaveValidator.js";
import { createPaidLeaveRecords } from "./paidLeaveRecords.js";

/**
 * Filing and deciding leave. A request starts pending; an administrator then
 * approves or rejects it exactly once, and each decision is recorded as a
 * LeaveApproval naming who made it. Only approval touches the leave balance.
 *
 * Only an active employee's leave can be approved. A deactivated employee's requests are kept, but left out of
 * the lists of requests to act on; their own history (listForEmployee) still has them.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/LeaveRequestRepository").LeaveRequestRepository} deps.leaveRequestRepository
 * @param {import("../../domain/interfaces/LeaveApprovalRepository").LeaveApprovalRepository} deps.leaveApprovalRepository
 * @param {import("../../domain/interfaces/LeaveBalanceRepository").LeaveBalanceRepository} deps.leaveBalanceRepository
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {import("../../domain/interfaces/LeaveTypeRepository").LeaveTypeRepository} deps.leaveTypeRepository
 * @param {import("../../domain/interfaces/AdministratorRepository").AdministratorRepository} deps.administratorRepository
 * @param {{createNotification: Function}} [deps.notificationUseCases] optional: when set, filing leave notifies the employee's manager
 * @param {import("../../domain/interfaces/AttendanceRepository").AttendanceRepository} [deps.attendanceRepository]
 *   without it approving paid leave creates no paid days
 * @param {import("../../domain/interfaces/SalaryRateRepository").SalaryRateRepository} [deps.salaryRateRepository]
 * @param {{effectiveShift: Function}} [deps.shiftLookup] without it leave days are Monday to Friday
 * @param {import("../../domain/interfaces/HolidayRepository").HolidayRepository} [deps.holidayRepository]
 * @param {number} [deps.utcOffsetMinutes] the workplace clock
 * @param {(work: () => Promise<any>) => Promise<any>} [deps.runInTransaction] keeps the writes of an approval together
 */
export const createLeaveRequestUseCases = ({
  leaveRequestRepository,
  leaveApprovalRepository,
  leaveBalanceRepository,
  employeeRepository,
  leaveTypeRepository,
  administratorRepository,
  notificationUseCases,
  attendanceRepository,
  salaryRateRepository,
  shiftLookup,
  holidayRepository,
  utcOffsetMinutes = 0,
  runInTransaction = (work) => work(),
}) => {
  const overlap = new LeaveOverlapValidator(leaveRequestRepository);
  const holidayCheck = new HolidayLeaveValidator(holidayRepository);
  // Filing and approving check the employee's other leave and then write: one at a time for each employee.
  const oneAtATime = createKeyedLock();
  const paidLeaveRecords =
    attendanceRepository &&
    createPaidLeaveRecords({
      attendanceRepository,
      holidayRepository,
      shiftLookup,
      resolveHourlyRate: createHourlyRateResolver(salaryRateRepository),
      utcOffsetMinutes,
    });

  /** The paid days an approval of this request has to create: none for unpaid leave. */
  const paidDaysFor = async (request) => {
    if (!paidLeaveRecords) return [];
    const leaveType = await leaveTypeRepository.findById(request.leaveTypeId);
    if (!leaveType?.isPaid) return [];
    const employee = await employeeRepository.findById(request.employeeId);
    if (!employee) throw new ValidationError("That employee does not exist");
    return paidLeaveRecords(request, employee);
  };

  const getOrThrow = async (id) => {
    const request = await leaveRequestRepository.findById(id);
    if (!request) throw new NotFoundError("Leave request not found");
    return request;
  };

  const assertActive = async (employeeId) => {
    const employee = await employeeRepository.findById(employeeId);
    if (!employee || employee.isActive === false) {
      throw new InvalidStateError("Only an active employee's leave can be approved");
    }
  };

  const deactivatedIds = async () =>
    (await employeeRepository.findAll()).filter((employee) => employee.isActive === false).map((employee) => employee.id);

  const assertPending = (request, action) => {
    if (request.status !== LeaveStatus.PENDING) {
      throw new InvalidStateError(`Only pending requests can be ${action}; this one is ${request.status}`);
    }
  };

  const cleanRemarks = (remarks) => {
    if (remarks === undefined || remarks === null) return "";
    if (typeof remarks !== "string") throw new ValidationError("remarks must be text");
    return remarks.trim();
  };

  /** An administrator, or the manager of the employee whose request it is. */
  const assertApprover = async (approverId, approverType, employeeId) => {
    if (approverType === "manager") {
      const employee = await employeeRepository.findById(employeeId);
      // Another manager's request is reported as not found, so ids cannot be probed.
      if (!approverId || !employee || employee.managerId !== approverId) throw new NotFoundError("Leave request not found");
    } else if (!approverId || !(await administratorRepository.findById(approverId))) {
      throw new ValidationError("The approving administrator does not exist");
    }
  };

  const approverName = async ({ approverId, approverType }) => {
    if (approverType === "manager") {
      const manager = await employeeRepository.findById(approverId);
      return manager ? `${manager.first_name} ${manager.last_name}`.trim() : "Your manager";
    }
    const approver = await administratorRepository.findById(approverId);
    return approver ? `${approver.first_name} ${approver.last_name}`.trim() || approver.username : "An administrator";
  };

  // Tells the employee's manager (if they have one) that a request is waiting. The request is already saved,
  // so a failure here is logged and never turned into an error for the employee.
  const notifyManager = async ({ employee, leaveType, request }) => {
    if (!notificationUseCases || !employee.managerId) return;
    try {
      const name = `${employee.first_name} ${employee.last_name}`.trim();
      const day = (value) => new Date(value).toISOString().slice(0, 10);
      const dates = day(request.startDate) === day(request.endDate) ? day(request.startDate) : `${day(request.startDate)} to ${day(request.endDate)}`;
      await notificationUseCases.createNotification({
        recipientEmployeeId: employee.managerId,
        title: "New leave request",
        subtitle: `${name} · ${leaveType.name}`,
        body: `${name} filed ${request.days} ${request.days === 1 ? "day" : "days"} of ${leaveType.name} (${dates}).${
          request.reason ? ` Reason: ${request.reason}` : ""
        }`,
      });
    } catch (error) {
      console.error("Could not notify the manager of a leave request", error);
    }
  };

  /** A request with the decision made on it; null while there is none. */
  const withDecision = async (request) => {
    if (request.status !== LeaveStatus.APPROVED && request.status !== LeaveStatus.REJECTED) {
      return { ...request, decision: null };
    }
    const approvals = await leaveApprovalRepository.findByLeaveRequestId(request.id);
    const latest = approvals[approvals.length - 1];
    if (!latest) return { ...request, decision: null };
    return {
      ...request,
      decision: {
        decision: latest.decision,
        decidedBy: await approverName(latest),
        decidedAt: latest.dateCreated,
        remarks: latest.remarks ?? "",
      },
    };
  };

  return {
    async listLeaveRequests() {
      const [requests, deactivated] = await Promise.all([leaveRequestRepository.findAll(), deactivatedIds()]);
      const hidden = new Set(deactivated);
      return requests.filter((request) => !hidden.has(request.employeeId));
    },

    async listLeaveRequestsPage(query) {
      const request = normalizePageQuery(query);
      const excludeEmployeeIds = await deactivatedIds();
      return toPage(await leaveRequestRepository.findPage(request, { excludeEmployeeIds }), request);
    },

    getLeaveRequest: getOrThrow,

    async listForEmployee(employeeId) {
      if (!(await employeeRepository.findById(employeeId))) {
        throw new NotFoundError("Employee not found");
      }
      return leaveRequestRepository.findByEmployeeId(employeeId);
    },

    /**
     * The employee's requests, each with the decision made on it (who, when, remarks) once it has one, so
     * the portal can show who approved or rejected it. `decision` is null while a request is undecided.
     */
    async listForEmployeeWithDecisions(employeeId) {
      return Promise.all((await this.listForEmployee(employeeId)).map(withDecision));
    },

    /** The requests of those who report to this manager, with each employee's and leave type's name. */
    async listForManager(managerId) {
      const [reports, types] = await Promise.all([
        employeeRepository.findByManagerId(managerId),
        leaveTypeRepository.findAll(),
      ]);
      const lists = await Promise.all(
        reports.filter((employee) => employee.isActive !== false).map(async (employee) =>
          (await leaveRequestRepository.findByEmployeeId(employee.id)).map((request) => ({
            ...request,
            employeeName: `${employee.first_name} ${employee.last_name}`.trim(),
            leaveTypeName: types.find((type) => type.id === request.leaveTypeId)?.name ?? "Leave",
          }))
        )
      );
      const newest = lists.flat().sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
      return Promise.all(newest.map(withDecision));
    },

    /** An employee files leave. It needs a balance for that leave type with enough days left. */
    async fileLeave(input = {}) {
      const { startDate, endDate } = validateLeaveRequest(input);
      WeekdayLeaveValidator.validate(startDate, endDate);
      await holidayCheck.validate({ dateFrom: startDate, dateTo: endDate });
      const days = await holidayCheck.countLeaveDays(startDate, endDate); // holidays are never leave days

      const employee = await employeeRepository.findById(input.employeeId);
      if (!employee) throw new ValidationError("That employee does not exist");
      if (employee.isActive === false) throw new ValidationError("A deactivated employee cannot file leave");
      const leaveType = await leaveTypeRepository.findById(input.leaveTypeId);
      if (!leaveType) throw new ValidationError("That leave type does not exist");

      const balance = await leaveBalanceRepository.findByEmployeeAndType(
        input.employeeId,
        input.leaveTypeId
      );
      if (!balance) {
        throw new ValidationError("This employee has no leave balance for that leave type");
      }
      if (balance.availableLeaves < days) {
        throw new ValidationError(
          `Not enough leave balance: ${days} day(s) requested, ${balance.availableLeaves} available`
        );
      }

      const request = await oneAtATime(input.employeeId, async () => {
        await overlap.validate({ employeeId: input.employeeId, dateFrom: startDate, dateTo: endDate, status: LeaveStatus.PENDING });
        return leaveRequestRepository.create({
          employeeId: input.employeeId,
          leaveTypeId: input.leaveTypeId,
          startDate,
          endDate,
          days,
          reason: input.reason?.trim() ?? "",
          status: LeaveStatus.PENDING,
        });
      });

      await notifyManager({ employee, leaveType, request });
      return request;
    },

    /**
     * Approves a pending request, deducts its days from the balance, records who approved and, for paid
     * leave, creates the paid days. These are written in one transaction.
     */
    async approveLeave(id, { approverId, approverType = "administrator", remarks } = {}) {
      const { employeeId } = await getOrThrow(id);
      return oneAtATime(employeeId, async () => {
        const request = await getOrThrow(id); // as it is now that this has its turn
        await assertApprover(approverId, approverType, employeeId);
        assertPending(request, "approved");
        await assertActive(employeeId);
        const note = cleanRemarks(remarks);
        await overlap.validate({
          employeeId,
          dateFrom: request.startDate,
          dateTo: request.endDate,
          status: LeaveStatus.APPROVED,
          excludeId: id,
        });
        // A holiday may have been declared since the request was filed.
        await holidayCheck.validate({ dateFrom: request.startDate, dateTo: request.endDate });

        const balance = await leaveBalanceRepository.findByEmployeeAndType(employeeId, request.leaveTypeId);
        if (!balance) throw new ValidationError("The employee no longer has a balance for this leave type");
        const paidDays = await paidDaysFor(request);

        return runInTransaction(async () => {
          // Deduct first, atomically and only if enough is left, so concurrent approvals cannot overspend.
          const deducted = await leaveBalanceRepository.deductAvailable(balance.id, request.days);
          if (!deducted) throw new ValidationError("Not enough leave balance to approve this request");

          const approved = await leaveRequestRepository.transitionStatus(id, LeaveStatus.PENDING, LeaveStatus.APPROVED);
          if (!approved) {
            // Someone else decided it between our check and now: give the days back.
            await leaveBalanceRepository.restoreAvailable(balance.id, request.days);
            throw new InvalidStateError("This request was already decided");
          }

          await leaveApprovalRepository.create({
            leaveRequestId: id,
            approverId,
            approverType,
            decision: ApprovalDecision.APPROVED,
            remarks: note,
          });
          for (const record of paidDays) await attendanceRepository.create(record);
          return approved;
        });
      });
    },

    /** Rejects a pending request and records who rejected it. The balance is untouched. */
    async rejectLeave(id, { approverId, approverType = "administrator", remarks } = {}) {
      const request = await getOrThrow(id);
      await assertApprover(approverId, approverType, request.employeeId);
      assertPending(request, "rejected");
      const note = cleanRemarks(remarks);

      const rejected = await leaveRequestRepository.transitionStatus(
        id,
        LeaveStatus.PENDING,
        LeaveStatus.REJECTED
      );
      if (!rejected) throw new InvalidStateError("This request was already decided");

      await leaveApprovalRepository.create({
        leaveRequestId: id,
        approverId,
        approverType,
        decision: ApprovalDecision.REJECTED,
        remarks: note,
      });
      return rejected;
    },

    /** Withdraws a pending request. Decided requests are history and stay as they are. */
    async cancelLeave(id) {
      const request = await getOrThrow(id);
      assertPending(request, "cancelled");

      const cancelled = await leaveRequestRepository.transitionStatus(
        id,
        LeaveStatus.PENDING,
        LeaveStatus.CANCELLED
      );
      if (!cancelled) throw new InvalidStateError("This request was already decided");
      return cancelled;
    },

    /**
     * An employee withdraws their own pending request. Someone else's request is reported as not
     * found, so an employee cannot learn which request ids exist.
     */
    async cancelOwnLeave(id, employeeId) {
      const request = await getOrThrow(id);
      if (String(request.employeeId) !== String(employeeId)) {
        throw new NotFoundError("Leave request not found");
      }
      return this.cancelLeave(id);
    },

    /** The decisions made on a request: who, when and why. */
    async listApprovals(id) {
      await getOrThrow(id);
      return leaveApprovalRepository.findByLeaveRequestId(id);
    },
  };
};
