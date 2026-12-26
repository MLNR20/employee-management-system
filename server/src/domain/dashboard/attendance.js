// Present-versus-absent figures. There is no clock-in data, so "absent" means "on approved leave":
// an employee with an approved leave request covering that day is absent, every other active
// employee is present. Days are calendar days as "YYYY-MM-DD" (UTC), which compare correctly as text.

export const toDay = (value) => new Date(value).toISOString().slice(0, 10);

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const addDays = (day, amount) => toDay(new Date(`${day}T00:00:00.000Z`).getTime() + amount * MS_PER_DAY);

const isWeekend = (day) => [0, 6].includes(new Date(`${day}T00:00:00.000Z`).getUTCDay());

/** The distinct employees whose approved leave covers `day`. */
export const absentOn = (day, leaves) =>
  new Set(
    leaves
      .filter((leave) => toDay(leave.startDate) <= day && day <= toDay(leave.endDate))
      .map((leave) => leave.employeeId)
  );

/**
 * One point per working day (Monday to Friday) in the `days` calendar days that end on `today`.
 * The active headcount is today's: leavers and joiners are not tracked historically.
 *
 * @param {{today: string, days: number, activeCount: number, leaves: Array<{employeeId: string, startDate: Date, endDate: Date}>}} input
 * @returns {Array<{date: string, present: number, absent: number}>}
 */
export function buildAttendance({ today, days, activeCount, leaves }) {
  const series = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const day = addDays(today, -offset);
    if (isWeekend(day)) continue;
    const absent = absentOn(day, leaves).size;
    series.push({ date: day, present: Math.max(0, activeCount - absent), absent });
  }
  return series;
}

/** The first day `days` calendar days ending on `today` covers. */
export const rangeStart = (today, days) => addDays(today, -(days - 1));

// The dashboard overview goes further than the figures above: it reads the time records, so it can tell
// who came in (on time or late), who is on approved leave and who has no record at all.

/** Monday to Friday, and not on the holiday calendar. */
export const isWorkingDay = (day, holidays = new Set()) => !isWeekend(day) && !holidays.has(day);

/** The working days from `from` to `to` (both included), oldest first. */
export function workingDaysBetween(from, to, holidays = new Set()) {
  const days = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (isWorkingDay(day, holidays)) days.push(day);
  }
  return days;
}

/** The first day of the month `months` months before the month `day` is in. */
export function monthsBefore(day, months) {
  const [year, month] = day.split("-").map(Number);
  return toDay(Date.UTC(year, month - 1 - months, 1));
}

/** Adds day counts up into one per month, dated "YYYY-MM". The days must be in order. */
export function byMonth(days) {
  const months = [];
  for (const { date, ...counts } of days) {
    const month = date.slice(0, 7);
    let total = months.at(-1);
    if (total?.date !== month) months.push((total = { date: month, present: 0, late: 0, onLeave: 0, noRecord: 0 }));
    for (const [key, value] of Object.entries(counts)) total[key] += value;
  }
  return months;
}

/**
 * Where everyone was on one day. Each employee expected that day (active, and hired by then) is counted
 * once: timed in on time (present) or late, else on approved leave, else with no record.
 *
 * @param {string} day "YYYY-MM-DD"
 * @param {{employees: Array, records: Array, leaves: Array}} input records are attendance records
 * @returns {{date: string, present: number, late: number, onLeave: number, noRecord: number}}
 */
export function dayBreakdown(day, { employees, records, leaves }) {
  const recorded = new Map(records.filter((record) => record.date === day && !record.leaveRequestId).map((record) => [record.employeeId, record]));
  const onLeave = absentOn(day, leaves);
  const counts = { date: day, present: 0, late: 0, onLeave: 0, noRecord: 0 };

  for (const employee of employees) {
    if (employee.isActive === false || (employee.hireDate && toDay(employee.hireDate) > day)) continue;
    const record = recorded.get(employee.id);
    if (record) counts[record.lateMinutes > 0 ? "late" : "present"]++;
    else counts[onLeave.has(employee.id) ? "onLeave" : "noRecord"]++;
  }
  return counts;
}
