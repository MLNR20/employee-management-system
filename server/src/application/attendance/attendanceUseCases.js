import { createCrudUseCases } from "../shared/crudUseCases.js";
import { PunchSource, PunchType } from "../../domain/attendance/Punch.js";
import { InvalidStateError, NotFoundError, ValidationError } from "../../domain/errors.js";
import { localDay, lateMinutesFor } from "../../domain/attendance/localTime.js";
import {
  DERIVED_FIELDS,
  assertValidAttendance,
  pickAttendanceFields,
} from "../../domain/attendance/attendanceRules.js";
import { computeDayDetails, computeHoursWorked, scheduledEndOf } from "../../domain/attendance/hourComputationService.js";
import { createHourlyRateResolver } from "./hourlyRate.js";
import { payableTotals } from "../../domain/overtime/payableTime.js";
import { createAttendanceFilterService } from "./attendanceFilterService.js";

const TIME_FIELDS = ["employeeId", "timeIn", "lunchOut", "lunchIn", "timeOut", "hourlyRate"];
const AUTO_STOP_AFTER_MS = 60 * 60 * 1000; // past the shift's scheduled end
const RECENT_RECORDS = 14; // how many past days an employee sees in the portal
const PUNCH_FOR = {
  timeIn: PunchType.CLOCK_IN,
  lunchOut: PunchType.LUNCH_START,
  lunchIn: PunchType.LUNCH_END,
  timeOut: PunchType.CLOCK_OUT,
};

/**
 * Daily time records. An employee times in (which fixes the hourly rate for the day and, when they
 * have a shift, how late they were), may go out to lunch and come back, then times out; the hours
 * worked are time in to time out less lunch. Administrators can also enter or correct a record by hand.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/AttendanceRepository").AttendanceRepository} deps.attendanceRepository
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {import("../../domain/interfaces/SalaryRateRepository").SalaryRateRepository} [deps.salaryRateRepository]
 *   without it the rate always comes from the salary
 * @param {{effectiveShift: (employeeId: string, day: string) => Promise<import("../../domain/shift/WorkShift").WorkShift | null>}} [deps.shiftLookup]
 *   without it no shift is recorded and nobody is ever late
 * @param {import("../../domain/interfaces/HolidayRepository").HolidayRepository} [deps.holidayRepository]
 *   without it no day is a holiday
 * @param {import("../../domain/interfaces/PunchRepository").PunchRepository} [deps.punchRepository]
 *   without it no punches are kept
 * @param {number} [deps.utcOffsetMinutes] the workplace clock: shifts and the working day are in local time
 * @param {() => Date} [deps.now] the clock; tests pass a fixed one
 * @param {(work: () => Promise<any>) => Promise<any>} [deps.runInTransaction] keeps the writes of `work` together
 * @param {import("../../domain/interfaces/OvertimeRequestRepository").OvertimeRequestRepository} [deps.overtimeRequestRepository]
 *   without it no overtime is ever approved
 */
export const createAttendanceUseCases = ({
  attendanceRepository,
  employeeRepository,
  salaryRateRepository,
  shiftLookup,
  holidayRepository,
  punchRepository,
  utcOffsetMinutes = 0,
  now = () => new Date(),
  runInTransaction = (work) => work(),
  overtimeRequestRepository,
}) => {
  const crud = createCrudUseCases({
    repository: attendanceRepository,
    entityName: "Attendance record",
    validate: assertValidAttendance,
    pickFields: (input) => pickAttendanceFields(input, utcOffsetMinutes),
  });

  const filters = createAttendanceFilterService({ attendanceRepository, employeeRepository });

  const dayOf = (instant) => localDay(instant, utcOffsetMinutes);

  const findActiveEmployee = async (employeeId) => {
    const employee = typeof employeeId === "string" ? await employeeRepository.findById(employeeId) : null;
    if (!employee || employee.isActive === false) throw new NotFoundError("Employee not found");
    return employee;
  };

  // A rate sent with an attendance request is never used: see hourlyRate.js.
  const resolveHourlyRate = createHourlyRateResolver(salaryRateRepository);

  /**
   * The shift the employee was on the day they timed in and how late they were. Like the rate, this is
   * worked out here and never taken from a request.
   */
  const scheduleFor = async (employeeId, timeIn) => {
    const shift = shiftLookup ? await shiftLookup.effectiveShift(employeeId, dayOf(timeIn)) : null;
    return shift
      ? { shiftId: shift.id, lateMinutes: lateMinutesFor(shift, timeIn, utcOffsetMinutes) }
      : { shiftId: null, lateMinutes: 0 };
  };

  /** Holiday, overtime, night work and lunch figures for a record, from its times, shift and day. */
  const detailsFor = async ({ employeeId, timeIn, lunchOut, lunchIn, timeOut }) => {
    const date = dayOf(timeIn);
    const [shift, holidays] = await Promise.all([
      shiftLookup ? shiftLookup.effectiveShift(employeeId, date) : null,
      holidayRepository ? holidayRepository.findBetween(date, date) : [],
    ]);
    return computeDayDetails(
      { date, timeIn, lunchOut, lunchIn, timeOut },
      { shift, isHoliday: holidays.length > 0, utcOffsetMinutes }
    );
  };

  const approvedOvertime = async (employeeId, day) =>
    overtimeRequestRepository ? overtimeRequestRepository.findApproved(employeeId, day) : [];

  /**
   * The paid hours and the overtime of a timed out record (see overtime/payableTime.js). Reads one thing at
   * a time, so it can be used inside a transaction.
   */
  const totalsFor = async (record) => {
    if (!record.timeOut) return { payableHours: undefined, overtimeHours: 0, overtimeRequestIds: [], overtimeRate: null };
    const day = dayOf(record.timeIn);
    const approved = await approvedOvertime(record.employeeId, day);
    const rate = approved.length && salaryRateRepository ? await salaryRateRepository.findEffective(record.employeeId, day) : null;
    const { hoursWorked, overtimeHours } = payableTotals(record, approved);
    return {
      payableHours: hoursWorked,
      overtimeHours,
      overtimeRequestIds: approved.map((request) => request.id),
      overtimeRate: rate?.hourlyRate ?? null,
    };
  };

  /** The same, named as the record stores it, for writing straight to the repository. */
  const storedTotals = async (record) => {
    const { payableHours, ...totals } = await totalsFor(record);
    return payableHours === undefined ? totals : { ...totals, hoursWorked: payableHours };
  };

  /**
   * How far an open record may be paid: an hour past its shift's scheduled end, or the end of approved
   * overtime if that is later. Null when there is no scheduled end to hold it to.
   */
  const capFor = async (open) => {
    const shift = shiftLookup ? await shiftLookup.effectiveShift(open.employeeId, open.date) : null;
    const end = scheduledEndOf(open, shift, utcOffsetMinutes);
    if (!end) return null;
    const graceEnd = new Date(end.getTime() + AUTO_STOP_AFTER_MS);
    // Someone who timed in, or went to lunch, after that has no shift end to be held to: only HR knows.
    if (new Date(open.timeIn) >= graceEnd || (open.lunchOut && new Date(open.lunchOut) > graceEnd)) return null;
    const approved = await approvedOvertime(open.employeeId, open.date);
    const capAt = new Date(Math.max(graceEnd, ...approved.map((request) => new Date(request.endOvertime))));
    return { shift, graceEnd, capAt };
  };

  /** When a lunch that was never ended (or ended after the record closes) is taken to have ended. */
  const lunchEndBy = (open, shift, closedAt) =>
    open.lunchOut && (!open.lunchIn || new Date(open.lunchIn) > closedAt)
      ? new Date(Math.min(new Date(open.lunchOut).getTime() + shift.lunchMinutes * 60 * 1000, closedAt.getTime()))
      : open.lunchIn;

  /**
   * Brings a record's punches into line with its times and returns the record. The record is already
   * saved, so a failure here is logged and never turned into an error for the person clocking.
   */
  const withPunches = async (record) => {
    if (!punchRepository) return record;
    try {
      const punches = (await punchRepository.findByAttendanceId(record.id)).filter((punch) => punch.isActive !== false);
      for (const [field, punchType] of Object.entries(PUNCH_FOR)) {
        const time = record[field] ? new Date(record[field]) : null;
        const existing = punches.filter((punch) => punch.punchType === punchType);
        const current = existing.find((punch) => time && new Date(punch.punchTimestamp).getTime() === time.getTime());

        for (const punch of existing) {
          if (punch !== current) await punchRepository.update(punch.id, { isActive: false });
        }
        if (time && !current) {
          await punchRepository.create({
            attendanceId: record.id,
            punchType,
            punchTimestamp: time,
            punchSource: PunchSource.WEB,
          });
        }
      }
    } catch (error) {
      console.error("Could not record the punches of an attendance record", error);
    }
    return record;
  };

  const assertOneRecordPerDay = async (employeeId, date, exceptId) => {
    const existing = await attendanceRepository.findByEmployeeAndDate(employeeId, date);
    if (existing && existing.id !== exceptId) {
      throw new InvalidStateError("This employee already has an attendance record for that day");
    }
  };

  const openRecord = async (employeeId) => {
    await findActiveEmployee(employeeId);
    const open = await attendanceRepository.findOpenByEmployeeId(employeeId);
    if (!open) throw new InvalidStateError("This employee has not timed in");
    return open;
  };

  /** Writes one more time onto the open record, after checking it still reads in order. */
  const stamp = async (open, changes) => {
    const next = { ...open, ...changes };
    assertValidAttendance(next);
    return withPunches(
      await attendanceRepository.update(open.id, {
        ...changes,
        hoursWorked: computeHoursWorked(next),
        ...(await detailsFor(next)),
        ...(next.timeOut && (await storedTotals(next))),
      })
    );
  };

  return {
    listAttendance: crud.list,

    /** One page of records, narrowed by period, department, position and search (see attendanceFilterService). */
    listAttendancePage: filters.page,
    /** Every record the same filters match, for exporting. */
    reportAttendance: filters.report,
    getAttendance: crud.get,

    /** Deleting a record deletes its punches with it. */
    async deleteAttendance(id) {
      await crud.remove(id);
      await punchRepository?.removeForAttendance(id);
    },

    /** The punches of one record, earliest first, replaced ones included (isActive false). */
    async listPunches(id) {
      await crud.get(id);
      return punchRepository ? punchRepository.findByAttendanceId(id) : [];
    },

    /** Administrator enters a whole record. The rate and shift come from what is on file for that day. */
    async addAttendance(input = {}) {
      assertValidAttendance(input);
      const employee = await findActiveEmployee(input.employeeId);
      const day = dayOf(input.timeIn);
      await assertOneRecordPerDay(input.employeeId, day);

      // HR's own times are paid in full: whatever the request says, nothing caps them.
      const entered = { ...input, payableUntil: null, actualTimeOut: null };
      const record = await crud.add({
        ...entered,
        hourlyRate: await resolveHourlyRate(employee, day),
        ...(await scheduleFor(input.employeeId, input.timeIn)),
        ...(await detailsFor(input)),
        ...(await totalsFor(entered)),
      });
      return withPunches(record);
    },

    /**
     * Administrator corrects a record. Fields that are left out keep their stored value, the rate
     * included. The shift and lateness are worked out again only when the employee or time in changes.
     */
    async updateAttendance(id, input = {}) {
      const existing = await crud.get(id);
      // What is worked out here may not be set by hand.
      const changes = Object.fromEntries(Object.entries(input).filter(([field]) => !DERIVED_FIELDS.includes(field)));
      const merged = { ...Object.fromEntries(TIME_FIELDS.map((field) => [field, existing[field]])), ...changes };

      assertValidAttendance(merged);
      const day = dayOf(merged.timeIn);
      await assertOneRecordPerDay(merged.employeeId, day, id);

      const newOwner = merged.employeeId !== existing.employeeId;
      if (newOwner) {
        if (existing.leaveRequestId) {
          throw new InvalidStateError("This record pays an approved leave, so it cannot be moved to another employee");
        }
        await findActiveEmployee(merged.employeeId);
      }

      const moved = newOwner || new Date(merged.timeIn).getTime() !== new Date(existing.timeIn).getTime();
      // Read before the transaction: these run in parallel, which a transaction does not allow.
      const schedule = moved ? await scheduleFor(merged.employeeId, merged.timeIn) : {};
      const details = await detailsFor(merged);
      // Changing a time is HR correcting the record, which lifts the cap. The form keeps minutes only.
      const minute = (value) => (value ? Math.floor(new Date(value).getTime() / 60000) : null);
      const corrected = ["timeIn", "lunchOut", "lunchIn", "timeOut"].some((field) => minute(merged[field]) !== minute(existing[field]));
      const cap = corrected ? { payableUntil: null, actualTimeOut: null } : {};
      const totals = await totalsFor({ ...merged, payableUntil: corrected ? null : existing.payableUntil });
      const record = await runInTransaction(async () => {
        // The stored rate belongs to one employee on one day, so it follows the record when either changes.
        if (salaryRateRepository && (newOwner || day !== existing.date)) {
          const assigned = await salaryRateRepository.findEffective(merged.employeeId, day);
          if (assigned) merged.hourlyRate = assigned.hourlyRate;
          else if (newOwner) {
            throw new ValidationError(`This employee has no hourly rate on file for ${day}. Assign one, then move the record.`);
          }
        }
        return crud.update(id, {
          ...merged,
          ...schedule,
          ...details,
          ...cap,
          ...totals,
        });
      });
      return withPunches(record);
    },

    /**
     * Closes every record still open an hour after its shift was due to end, as timed out at that moment, or
     * at the end of approved overtime if that is later. A record without a scheduled end (no shift, or a day
     * off) is left open and counted as skipped.
     */
    async stopOverdue() {
      let stopped = 0;
      let skipped = 0;
      for (const open of await attendanceRepository.findAllOpen()) {
        try {
          const cap = await capFor(open);
          if (!cap) {
            skipped++;
            continue;
          }
          const stopAt = cap.capAt;
          if (now() < stopAt) continue; // not overdue yet

          const next = { ...open, lunchIn: lunchEndBy(open, cap.shift, stopAt), timeOut: stopAt, payableUntil: cap.graceEnd };
          const record = await attendanceRepository.closeIfOpen(open.id, {
            lunchIn: next.lunchIn,
            timeOut: stopAt,
            autoStoppedAt: stopAt,
            payableUntil: cap.graceEnd,
            hoursWorked: computeHoursWorked(next),
            ...(await detailsFor(next)),
            ...(await storedTotals(next)),
          });
          if (!record) continue; // the employee timed out while this was running
          await withPunches(record);
          stopped++;
        } catch (error) {
          console.error(`Could not stop attendance record ${open.id}`, error);
          skipped++;
        }
      }
      return { stopped, skipped };
    },

    /**
     * Brings that day's record up to date with the employee's approved overtime. The figures are worked out
     * afresh from the approved requests, so running it again adds nothing twice. A record still open picks
     * them up when it is closed.
     */
    async applyApprovedOvertime(employeeId, day) {
      const record = await attendanceRepository.findByEmployeeAndDate(employeeId, day);
      if (!record?.timeOut) return null;
      return attendanceRepository.update(record.id, await storedTotals(record));
    },

    /**
     * What an employee sees of their own attendance: today's record (the one still open, else the
     * one for today's working day, else null) and their latest records, newest first.
     */
    async myAttendance(employeeId) {
      await findActiveEmployee(employeeId);
      const today =
        (await attendanceRepository.findOpenByEmployeeId(employeeId)) ??
        (await attendanceRepository.findByEmployeeAndDate(employeeId, dayOf(now())));
      return { today, recent: await attendanceRepository.findByEmployeeId(employeeId, RECENT_RECORDS) };
    },

    /** Time in: starts the day and records the hourly rate it will be paid at and how late it is. */
    async timeIn(employeeId) {
      const employee = await findActiveEmployee(employeeId);
      const time = now();

      if (await attendanceRepository.findOpenByEmployeeId(employeeId)) {
        throw new InvalidStateError("This employee is already timed in. Time out first.");
      }
      await assertOneRecordPerDay(employeeId, dayOf(time));

      const rate = await resolveHourlyRate(employee, dayOf(time));
      assertValidAttendance({ employeeId, timeIn: time, hourlyRate: rate });
      const record = await crud.add({
        employeeId,
        timeIn: time,
        hourlyRate: rate,
        ...(await scheduleFor(employeeId, time)),
        ...(await detailsFor({ employeeId, timeIn: time })),
      });
      return withPunches(record);
    },

    async lunchOut(employeeId) {
      const open = await openRecord(employeeId);
      if (open.lunchOut) throw new InvalidStateError("Lunch has already been taken today");
      return stamp(open, { lunchOut: now() });
    },

    async lunchIn(employeeId) {
      const open = await openRecord(employeeId);
      if (!open.lunchOut) throw new InvalidStateError("This employee has not gone out to lunch");
      if (open.lunchIn) throw new InvalidStateError("Lunch has already ended");
      return stamp(open, { lunchIn: now() });
    },

    /**
     * Time out: closes the day and works out the hours. Lunch must be over first. Past the cap (an hour after
     * the shift, or approved overtime) the record closes at the cap, and the real time is kept beside it.
     */
    async timeOut(employeeId) {
      const open = await openRecord(employeeId);
      if (open.lunchOut && !open.lunchIn) throw new InvalidStateError("Come back from lunch before timing out");
      const time = now();
      const cap = await capFor(open);
      if (!cap) return stamp(open, { timeOut: time });

      const late = time > cap.capAt;
      const timeOut = late ? cap.capAt : time;
      return stamp(open, {
        timeOut,
        lunchIn: lunchEndBy(open, cap.shift, timeOut),
        payableUntil: cap.graceEnd,
        ...(late && { actualTimeOut: time }),
      });
    },
  };
};
