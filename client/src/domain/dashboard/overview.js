// What the dashboard works out from dates. Days are "YYYY-MM-DD" text and are read as UTC, so no time
// zone can shift them.

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const NEW_HIRE_WINDOW = 60;
const THIRTEENTH_MONTH_WINDOW = 60;

const toDate = (day) => new Date(`${day}T00:00:00.000Z`);
const toDay = (date) => date.toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / MS_PER_DAY);

export const addDays = (day, amount) => toDay(new Date(toDate(day).getTime() + amount * MS_PER_DAY));

/** Today in the browser's own time zone. */
export const localToday = (now = new Date()) => toDay(new Date(now.getTime() - now.getTimezoneOffset() * 60000));

/** formatDay("2026-12-11", { weekday: "long", month: "short", day: "numeric" }) */
export const formatDay = (day, options = { month: "short", day: "numeric" }) =>
  toDate(day).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

/** "Dec 2, 2026", "Nov 23–27, 2026" or "Nov 30 – Dec 2, 2026". */
export function formatRange(from, to) {
  const full = { month: "short", day: "numeric", year: "numeric" };
  if (from === to) return formatDay(from, full);
  if (from.slice(0, 4) !== to.slice(0, 4)) return `${formatDay(from, full)} – ${formatDay(to, full)}`;
  if (from.slice(0, 7) !== to.slice(0, 7)) return `${formatDay(from)} – ${formatDay(to, full)}`;
  return `${formatDay(from)}–${Number(to.slice(8))}, ${to.slice(0, 4)}`;
}

const count = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

/** How urgent a pending leave is, from the day it starts. */
export function leaveTiming(start, today) {
  const away = daysBetween(today, start);
  if (away < 0) return { label: `Overdue ${count(-away, "day")}`, tone: "overdue" };
  if (away === 0) return { label: "Starts today", tone: "soon" };
  return { label: `Starts in ${count(away, "day")}`, tone: away <= 7 ? "soon" : "later" };
}

/**
 * The overview's day as three figures: everyone who timed in (on time or late) is present, everyone expected
 * who did not is absent, whether on approved leave or with no record.
 *
 * @returns {{total: number, present: number, absent: number, onLeave: number, when: string} | null}
 */
export function headcountOf(overview) {
  const day = overview?.day;
  if (!day) return null;
  return {
    total: overview.total,
    present: day.present + day.late,
    absent: day.onLeave + day.noRecord,
    onLeave: day.onLeave,
    when: day.date === overview.today ? "today" : `on ${formatDay(day.date, { weekday: "short", month: "short", day: "numeric" })}`,
  };
}

/** "Today", "Tomorrow" or "In 12 days". */
export const awayLabel = (days) => (days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`);

/** The Monday and Friday of the week `day` is in. */
export function weekOf(day) {
  const monday = addDays(day, -((toDate(day).getUTCDay() + 6) % 7));
  return { from: monday, to: addDays(monday, 4) };
}

/** The next cut-off: the 15th, or the last day of the month (see the payroll periods). */
export function nextPayrollCutoff(today) {
  const [year, month, date] = today.split("-").map(Number);
  return date <= 15 ? `${today.slice(0, 8)}15` : toDay(new Date(Date.UTC(year, month, 0)));
}

/** The 13th month pay is due by 24 December. */
const nextThirteenthMonth = (today) => {
  const year = Number(today.slice(0, 4));
  return today <= `${year}-12-24` ? `${year}-12-24` : `${year + 1}-12-24`;
};

/** The next day a monthly task falls on, from `today` on. A day the month does not have becomes its last day. */
export function nextMonthly(first, today) {
  if (first >= today) return first;
  const [year, month] = today.split("-").map(Number);
  const date = Number(first.slice(8));
  const inMonth = (offset) => {
    const last = new Date(Date.UTC(year, month + offset, 0)).getUTCDate();
    return toDay(new Date(Date.UTC(year, month - 1 + offset, Math.min(date, last))));
  };
  const thisMonth = inMonth(0);
  return thisMonth >= today ? thisMonth : inMonth(1);
}

const andOthers = (name, others) => (others > 0 ? `${name} +${others} more` : name);

/**
 * What is coming up, soonest first: the payroll cut-off, the 13th month deadline when it is near, the
 * next new hire and HR's own tasks (a one-time task stays, as overdue, until it is removed). Anniversaries and birthdays have their own panels, filled by the server.
 *
 * @param {{today: string, employees?: Array, tasks?: Array}} input
 * @returns {Array<{kind: string, id?: string, title: string, date: string, detail: string}>}
 */
export function upcomingEvents({ today, employees = [], tasks = [] }) {
  const events = [];
  const long = { weekday: "long", month: "short", day: "numeric" };
  const add = (kind, title, date, who) =>
    events.push({ kind, title, date, detail: who ? `${who} · ${formatDay(date)}` : formatDay(date, long) });

  add("cutoff", "Payroll cutoff", nextPayrollCutoff(today));

  const thirteenth = nextThirteenthMonth(today);
  if (daysBetween(today, thirteenth) <= THIRTEENTH_MONTH_WINDOW) add("thirteenth", "13th month pay deadline", thirteenth);

  const hired = employees
    .filter((employee) => employee.isActive !== false && employee.hireDate)
    .map((employee) => ({ name: employee.fullName, day: String(employee.hireDate).slice(0, 10) }));

  const starting = hired
    .filter(({ day }) => day > today && daysBetween(today, day) <= NEW_HIRE_WINDOW)
    .sort((a, b) => a.day.localeCompare(b.day) || a.name.localeCompare(b.name));
  if (starting.length > 0) add("newHire", "New hire starting", starting[0].day, andOthers(starting[0].name, starting.length - 1));

  for (const task of tasks.filter((task) => task.isActive !== false)) {
    const date = task.isRecurring ? nextMonthly(task.dueDate, today) : task.dueDate;
    const when = formatDay(date, long);
    const detail = date < today ? `Overdue · ${when}` : task.isRecurring ? `${when} · Monthly` : when;
    events.push({ kind: "task", id: task.id, title: task.title, date, detail });
  }

  return events.sort((a, b) => a.date.localeCompare(b.date));
}
