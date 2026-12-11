// Every month is paid in two cut-offs: the 1st to the 15th, and the 16th to the end of the month (the
// 30th in most months, the 31st or the 28th/29th in the others, so no day is ever left unpaid).

/** The first month payroll periods are created for ("YYYY-MM"). */
export const FIRST_PERIOD_MONTH = "2026-10";

/** The two cut-offs of a month given as "YYYY-MM", in order. */
export function periodsOfMonth(month) {
  const [year, number] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return [
    { from: `${month}-01`, to: `${month}-15` },
    { from: `${month}-16`, to: `${month}-${lastDay}` },
  ];
}

const nextMonth = (month) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 7);
};

/** The cut-offs of every month from `firstMonth` to `lastMonth` (both "YYYY-MM", both included). */
export function periodsThrough(lastMonth, firstMonth = FIRST_PERIOD_MONTH) {
  const periods = [];
  for (let month = firstMonth; month <= lastMonth; month = nextMonth(month)) periods.push(...periodsOfMonth(month));
  return periods;
}
