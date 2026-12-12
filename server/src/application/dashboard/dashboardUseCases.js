import {
  absentOn,
  buildAttendance,
  dayBreakdown,
  rangeStart,
  toDay,
  workingDaysUntil,
} from "../../domain/dashboard/attendance.js";
import { localDay } from "../../domain/attendance/localTime.js";

export const DEFAULT_DAYS = 14;
export const MAX_DAYS = 90;
export const HISTORY_DAYS = 10; // working days charted by the overview
const HOLIDAYS_SHOWN = 3;

const clampDays = (value) => {
  const days = Number.parseInt(value, 10);
  return Number.isFinite(days) && days > 0 ? Math.min(days, MAX_DAYS) : DEFAULT_DAYS;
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
   * What the dashboard screen shows: where everyone was on each of the last ten working days (from the
   * time records and approved leave) and the next holidays. `day` is the latest of those days, which is
   * today unless today is a rest day or a holiday.
   */
  async overview() {
    const today = localDay(now(), utcOffsetMinutes);
    // Far enough back to find ten working days, and far enough ahead to find the next holidays.
    const holidays = holidayRepository
      ? await holidayRepository.findBetween(rangeStart(today, 60), rangeStart(today, -366))
      : [];
    holidays.sort((a, b) => a.date.localeCompare(b.date));
    const days = workingDaysUntil(today, HISTORY_DAYS, new Set(holidays.map((holiday) => holiday.date)));

    const [headcount, employees, records, leaves] = await Promise.all([
      employeeRepository.summary(),
      employeeRepository.findAll(),
      attendanceRepository ? attendanceRepository.findBetween(days[0], days.at(-1)) : [],
      leaveRequestRepository.findApprovedBetween(days[0], days.at(-1)),
    ]);
    const history = days.map((day) => dayBreakdown(day, { employees, records, leaves }));

    return {
      today,
      total: headcount.total,
      todayHoliday: holidays.find((holiday) => holiday.date === today)?.name ?? null,
      day: history.at(-1),
      history,
      holidays: holidays
        .filter((holiday) => holiday.date >= today)
        .slice(0, HOLIDAYS_SHOWN)
        .map(({ date, name, type }) => ({ date, name, type })),
    };
  },

  /** Headcount today: total, active, present and absent (on approved leave). */
  async summary() {
    const today = toDay(now());
    const [headcount, leaves] = await Promise.all([
      employeeRepository.summary(),
      leaveRequestRepository.findApprovedBetween(today, today),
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
      leaveRequestRepository.findApprovedBetween(rangeStart(today, range), today),
    ]);
    return buildAttendance({ today, days: range, activeCount: headcount.active, leaves });
  },
});
