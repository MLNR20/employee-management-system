// The payroll periods the server stores (1st to 15th, 16th to the end of the month) as the screen uses them.

const pad = (number) => String(number).padStart(2, "0");
const dayOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const periodLabel = ({ from, to }) => {
  const start = new Date(`${from}T00:00:00`);
  const month = start.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  return `${month} ${start.getDate()}-${new Date(`${to}T00:00:00`).getDate()}`;
};

/** The periods that have started, newest first, each with the id and label of its option. */
export function startedPeriods(periods, today = new Date()) {
  return periods
    .filter((period) => period.from <= dayOf(today))
    .sort((a, b) => b.from.localeCompare(a.from))
    .map(({ from, to }) => ({ from, to, id: `${from}_${to}`, label: periodLabel({ from, to }) }));
}

/** The latest period that has finished, which is the one HR is normally about to pay; else the newest. */
export const defaultPeriod = (schedule, today = new Date()) =>
  schedule.find((period) => period.to < dayOf(today)) ?? schedule[0];
