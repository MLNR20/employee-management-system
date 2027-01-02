import {
  absentOn,
  buildAttendance,
  byMonth,
  dayBreakdown,
  monthsBefore,
  rangeStart,
  toDay,
  workingDaysBetween,
} from "../../domain/dashboard/attendance.js";
import { upcomingMilestones } from "../../domain/milestone/milestoneRules.js";
import { localDay } from "../../domain/attendance/localTime.js";

export const DEFAULT_DAYS = 14;
export const MAX_DAYS = 90;
export const DEFAULT_PERIOD = "month";
// Where the overview's chart starts for each period it offers. A year is charted month by month.
const PERIOD_STARTS = {
  week: (today) => rangeStart(today, 7),
  month: (today) => rangeStart(today, 30),
  year: (today) => monthsBefore(today, 11),
};
// Far enough back to find the latest working day, whatever the holidays.
const LATEST_DAY_WINDOW = 60;
const HOLIDAYS_SHOWN = 3;

const clampDays = (value) => {
  const days = Number.parseInt(value, 10);
  return Number.isFinite(days) && days > 0 ? Math.min(days, MAX_DAYS) : DEFAULT_DAYS;
};

/** Approved leave in the range, without that of deactivated employees, who are not counted as absent. */
const activeLeaves = async ({ employeeRepository, leaveRequestRepository }, from, to) => {
  const [leaves, employees] = await Promise.all([
    leaveRequestRepository.findApprovedBetween(from, to),
    employeeRepository.findAll(),
  ]);
  const deactivated = new Set(employees.filter((employee) => employee.isActive === false).map((employee) => employee.id));
  return leaves.filter((leave) => !deactivated.has(leave.employeeId));
};

/**
 * Figures for the dashboard. "Absent" means on approved leave (see domain/dashboard/attendance.js).
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {import("../../domain/interfaces/LeaveRequestRepository").LeaveRequestRepository} deps.leaveRequestRepository
 * @param {import("../../domain/interfaces/AttendanceRepository").AttendanceRepository} [deps.attendanceRepository]
 *   without it the overview has no time records
 * @param {import("../../domain/interfaces/HolidayRepository").HolidayRepository} [deps.holidayRepository]
 *   without it no day is a holiday
 * @param {number} [deps.utcOffsetMinutes] the workplace clock, which the time records' days are in
 * @param {() => Date} [deps.now] the clock, replaceable in tests
 */
export const createDashboardUseCases = ({
  employeeRepository,
  leaveRequestRepository,
  attendanceRepository,
  holidayRepository,
  utcOffsetMinutes = 0,
  now = () => new Date(),
}) => ({
  /**
   * What the dashboard screen shows: where everyone was over the chosen period (from the time records and
   * approved leave), the next holidays, and the anniversaries and birthdays coming up. `day` is the latest working day, which is today unless today
   * is a rest day or a holiday. `history` has one entry per working day for "week" and "month" (the
   * default), and one per month, adding its working days up, for "year".
   */
  async overview({ period } = {}) {
    const chosen = Object.hasOwn(PERIOD_STARTS, period) ? period : DEFAULT_PERIOD;
    const today = localDay(now(), utcOffsetMinutes);
    const start = PERIOD_STARTS[chosen](today);
    const earliest = [start, rangeStart(today, LATEST_DAY_WINDOW)].sort()[0];
    // Back over everything charted, and far enough ahead to find the next holidays.
    const holidays = holidayRepository
      ? await holidayRepository.findBetween(earliest, rangeStart(today, -366))
      : [];
    holidays.sort((a, b) => a.date.localeCompare(b.date));
    const workingDays = workingDaysBetween(earliest, today, new Set(holidays.map((holiday) => holiday.date)));
    const latest = workingDays.at(-1);
    const days = workingDays.filter((day) => day >= start);

    const [headcount, employees, records, leaves] = await Promise.all([
      employeeRepository.summary(),
      employeeRepository.findAll(),
      attendanceRepository ? attendanceRepository.findBetween(earliest, latest) : [],
      leaveRequestRepository.findApprovedBetween(earliest, latest),
    ]);
    // Grouped once, so a year of records is not searched again for each of its days.
    const recordsOn = new Map();
    for (const record of records) {
      if (!recordsOn.has(record.date)) recordsOn.set(record.date, []);
      recordsOn.get(record.date).push(record);
    }
    const breakdown = (day) => dayBreakdown(day, { employees, records: recordsOn.get(day) ?? [], leaves });
    const history = days.map(breakdown);

    return {
      today,
      total: headcount.total,
      todayHoliday: holidays.find((holiday) => holiday.date === today)?.name ?? null,
      day: breakdown(latest),
      period: chosen,
      history: chosen === "year" ? byMonth(history) : history,
      holidays: holidays
        .filter((holiday) => holiday.date >= today)
        .slice(0, HOLIDAYS_SHOWN)
        .map(({ date, name, type }) => ({ date, name, type })),
      milestones: upcomingMilestones(employees, today),
    };
  },

  /** Headcount today: total, active, present and absent (on approved leave). */
  async summary() {
    const today = toDay(now());
    const [headcount, leaves] = await Promise.all([
      employeeRepository.summary(),
      activeLeaves({ employeeRepository, leaveRequestRepository }, today, today),
    ]);
    const absent = absentOn(today, leaves).size;
    return {
      date: today,
      total: headcount.total,
      active: headcount.active,
      inactive: headcount.inactive,
      present: Math.max(0, headcount.active - absent),
      absent,
    };
  },

  /** Present versus absent for each working day in the last `days` calendar days (default 14, at most 90). */
  async attendance({ days } = {}) {
    const range = clampDays(days);
    const today = toDay(now());
    const [headcount, leaves] = await Promise.all([
      employeeRepository.summary(),
      activeLeaves({ employeeRepository, leaveRequestRepository }, rangeStart(today, range), today),
    ]);
    return buildAttendance({ today, days: range, activeCount: headcount.active, leaves });
  },
});
