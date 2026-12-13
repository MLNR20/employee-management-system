import { toDay } from "../dashboard/attendance.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * The yearly milestones that are announced ahead of time. Another one is another entry here: `dateOf`
 * gives the day it repeats from, and `leadDays` how long before it the dashboard starts to show it.
 * `minYears` is how many years must have passed, so joining is not itself an anniversary.
 */
export const MILESTONES = Object.freeze([
  { kind: "anniversary", leadDays: 7 * 7, minYears: 1, dateOf: (employee) => employee.hireDate },
  { kind: "birthday", leadDays: 14, minYears: 0, dateOf: (employee) => employee.birthDate },
]);

const utc = (day) => new Date(`${day}T00:00:00Z`);

/** The first time the month and day of `from` come round on or after `today`. 29 February falls on 1 March. */
function nextOccurrence(from, today) {
  const [, month, date] = from.split("-").map(Number);
  let year = Number(today.slice(0, 4));
  const inYear = () => new Date(Date.UTC(year, month - 1, date)).toISOString().slice(0, 10);
  if (inYear() < today) year += 1;
  return { date: inYear(), years: year - Number(from.slice(0, 4)) };
}

/**
 * The milestones of active employees that are within their lead time of `today`, soonest first. Only the
 * day of the occurrence is given out, never the year someone was born.
 *
 * @param {Array} employees
 * @param {string} today "YYYY-MM-DD"
 * @returns {Array<{kind: string, employeeId: string, name: string, date: string, daysAway: number, years: number|null}>}
 */
export function upcomingMilestones(employees, today, milestones = MILESTONES) {
  const found = [];
  for (const employee of employees) {
    if (employee.isActive === false) continue;
    for (const { kind, leadDays, minYears, dateOf } of milestones) {
      const from = dateOf(employee);
      if (!from) continue;
      const { date, years } = nextOccurrence(toDay(from), today);
      const daysAway = Math.round((utc(date) - utc(today)) / MS_PER_DAY);
      if (daysAway > leadDays || years < minYears) continue;
      found.push({
        kind,
        employeeId: employee.id,
        name: `${employee.first_name} ${employee.last_name}`,
        date,
        daysAway,
        years: minYears > 0 ? years : null,
      });
    }
  }
  return found.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}
