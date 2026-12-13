// What the dashboard works out from dates. Days are "YYYY-MM-DD" text and are read as UTC, so no time
// zone can shift them.

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ANNIVERSARY_WINDOW = 30;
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

/** The next anniversary of `hired` on or after `today`, and how many years it marks. */
function nextAnniversary(hired, today) {
  const [, month, date] = hired.split("-").map(Number);
  let year = Number(today.slice(0, 4));
  let day = toDay(new Date(Date.UTC(year, month - 1, date)));
  if (day < today) day = toDay(new Date(Date.UTC(++year, month - 1, date)));
  return { day, years: year - Number(hired.slice(0, 4)) };
}

const andOthers = (name, others) => (others > 0 ? `${name} +${others} more` : name);

/**
 * What is coming up, soonest first: the payroll cut-off, the 13th month deadline when it is near, the
 * next work anniversary and the next new hire.
 *
 * @param {{today: string, employees: Array}} input
 * @returns {Array<{kind: string, title: string, date: string, detail: string}>}
 */
export function upcomingEvents({ today, employees = [] }) {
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

  const anniversaries = hired
    .filter(({ day }) => day <= today)
    .map(({ name, day }) => ({ name, ...nextAnniversary(day, today) }))
    .filter(({ day, years }) => years > 0 && daysBetween(today, day) <= ANNIVERSARY_WINDOW)
    .sort((a, b) => a.day.localeCompare(b.day) || a.name.localeCompare(b.name));
  if (anniversaries.length > 0) {
    const [first] = anniversaries;
    add("anniversary", `Work anniversary (${count(first.years, "year")})`, first.day, andOthers(first.name, anniversaries.length - 1));
  }

  const starting = hired
    .filter(({ day }) => day > today && daysBetween(today, day) <= NEW_HIRE_WINDOW)
    .sort((a, b) => a.day.localeCompare(b.day) || a.name.localeCompare(b.name));
  if (starting.length > 0) add("newHire", "New hire starting", starting[0].day, andOthers(starting[0].name, starting.length - 1));

  return events.sort((a, b) => a.date.localeCompare(b.date));
}
