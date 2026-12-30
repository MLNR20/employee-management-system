import { createHourlyRateResolver } from "./hourlyRate.js";
import { absentOn, rangeStart, workingDaysBetween } from "../../domain/dashboard/attendance.js";
import { localDay } from "../../domain/attendance/localTime.js";

export const DEFAULT_SAMPLE_DAYS = 30;
export const MAX_SAMPLE_DAYS = 90;

// A number from 0 to 9999 that is always the same for one employee and day, so a day filled today looks as it
// would have if it had been filled with all the others.
const rollFor = (employeeId, date, salt) => {
  let hash = 0;
  for (const character of `${salt}:${employeeId}:${date}`) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  // Scrambled (MurmurHash3's finishing step), or neighbouring days would get neighbouring numbers.
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) % 10000;
};

const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** A made-up office day on the workplace clock: in around 08:00 (late about one day in twenty), out after 17:00. */
function sampleTimes(employeeId, date) {
  const late = rollFor(employeeId, date, "late") < 500;
  const arrival = rollFor(employeeId, date, "in");
  return {
    timeIn: late ? 8 * 60 + 12 + (arrival % 27) : 7 * 60 + 48 + (arrival % 21),
    lunchOut: 12 * 60,
    lunchIn: 13 * 60,
    timeOut: 17 * 60 + (rollFor(employeeId, date, "out") % 8),
  };
}

/**
 * Fills in made-up time records for the recent working days that have none, so a demo does not look empty.
 * Only adds: a day an employee already has a record for, or is on approved leave, is left alone. Weekends,
 * holidays, days before the hire date and employees with no pay rate are skipped. Times that have not come yet
 * are left off today's records.
 *
 * @param {Object} deps
 * @param {{addAttendance: (input: Object) => Promise<{lateMinutes: number}>}} deps.attendanceUseCases
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {import("../../domain/interfaces/AttendanceRepository").AttendanceRepository} deps.attendanceRepository
 * @param {import("../../domain/interfaces/LeaveRequestRepository").LeaveRequestRepository} deps.leaveRequestRepository
 * @param {import("../../domain/interfaces/HolidayRepository").HolidayRepository} deps.holidayRepository
 * @param {import("../../domain/interfaces/SalaryRateRepository").SalaryRateRepository} [deps.salaryRateRepository]
 * @param {number} [deps.utcOffsetMinutes] the workplace clock
 * @param {() => Date} [deps.now] the clock, replaceable in tests
 * @returns {(options?: {days?: number, apply?: boolean}) => Promise<{from: string, to: string, dates: Array<{date: string, records: number}>, late: number, noRate: number}>}
 *   without `apply` nothing is written and `records` is what would be added
 */
export const createSampleAttendance = ({
  attendanceUseCases,
  employeeRepository,
  attendanceRepository,
  leaveRequestRepository,
  holidayRepository,
  salaryRateRepository,
  utcOffsetMinutes = 0,
  now = () => new Date(),
}) => {
  const resolveHourlyRate = createHourlyRateResolver(salaryRateRepository);

  const hasRate = async (employee, day) => {
    try {
      await resolveHourlyRate(employee, day);
      return true;
    } catch (error) {
      if (error.name !== "ValidationError") throw error;
      return false;
    }
  };

  return async ({ days = DEFAULT_SAMPLE_DAYS, apply = false } = {}) => {
    if (!Number.isInteger(days) || days < 1 || days > MAX_SAMPLE_DAYS) {
      throw new RangeError(`days must be a whole number from 1 to ${MAX_SAMPLE_DAYS}`);
    }
    const instant = now();
    const to = localDay(instant, utcOffsetMinutes);
    const from = rangeStart(to, days);
    const [holidays, records, leaves, employees] = await Promise.all([
      holidayRepository.findBetween(from, to),
      attendanceRepository.findBetween(from, to),
      leaveRequestRepository.findApprovedBetween(from, to),
      employeeRepository.findAll(),
    ]);
    const recorded = new Set(records.map((record) => `${record.employeeId} ${record.date}`));
    const at = (date, minutes) => new Date(Date.parse(`${date}T${clock(minutes)}:00.000Z`) - utcOffsetMinutes * 60000);
    const withoutRate = new Set();
    const dates = [];
    let late = 0;

    for (const date of workingDaysBetween(from, to, new Set(holidays.map((holiday) => holiday.date)))) {
      const onLeave = absentOn(date, leaves);
      let added = 0;
      for (const employee of employees) {
        if (employee.isActive === false || recorded.has(`${employee.id} ${date}`) || onLeave.has(employee.id)) continue;
        if (employee.hireDate && new Date(employee.hireDate).toISOString().slice(0, 10) > date) continue;

        const times = Object.fromEntries(
          Object.entries(sampleTimes(employee.id, date))
            .map(([field, minutes]) => [field, at(date, minutes)])
            .filter(([, time]) => time <= instant)
        );
        if (!times.timeIn) continue;
        if (!(await hasRate(employee, date))) {
          withoutRate.add(employee.id);
          continue;
        }

        if (apply) {
          const record = await attendanceUseCases.addAttendance({ employeeId: employee.id, date, ...times });
          if (record.lateMinutes > 0) late++;
        }
        added++;
      }
      if (added) dates.push({ date, records: added });
    }

    return { from, to, dates, late, noRate: withoutRate.size };
  };
};
