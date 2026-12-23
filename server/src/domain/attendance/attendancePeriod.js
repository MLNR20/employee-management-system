import { ValidationError } from "../errors.js";

/** The periods attendance can be filtered by, and the shape of the value that names one. */
const PERIODS = {
  day: /^(\d{4})-(\d{2})-(\d{2})$/,
  month: /^(\d{4})-(\d{2})$/,
  year: /^(\d{4})$/,
};

const pad = (number) => String(number).padStart(2, "0");
const daysIn = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/**
 * The first and last working day ("YYYY-MM-DD", both included) of a day, month or year:
 * periodRange("month", "2028-02") is { from: "2028-02-01", to: "2028-02-29" }.
 * Returns null when no period is asked for, and throws ValidationError for one that makes no sense.
 */
export const periodRange = (period, value) => {
  if (!period) return null;
  const pattern = Object.hasOwn(PERIODS, period) ? PERIODS[period] : null;
  if (!pattern) throw new ValidationError("The period must be day, month or year.");

  const match = typeof value === "string" ? pattern.exec(value) : null;
  const [, year, month, day] = match ?? [];
  const monthOk = month === undefined || (Number(month) >= 1 && Number(month) <= 12);
  const dayOk = day === undefined || (monthOk && Number(day) >= 1 && Number(day) <= daysIn(Number(year), Number(month)));
  if (!match || !monthOk || !dayOk) {
    throw new ValidationError(`Give the ${period} as ${period === "day" ? "YYYY-MM-DD" : period === "month" ? "YYYY-MM" : "YYYY"}.`);
  }

  if (period === "day") return { from: value, to: value };
  if (period === "month") return { from: `${value}-01`, to: `${value}-${pad(daysIn(Number(year), Number(month)))}` };
  return { from: `${year}-01-01`, to: `${year}-12-31` };
};

/**
 * The working days from `from` to `to` ("YYYY-MM-DD", both included). Either end may be left out,
 * which leaves it open. Returns null when neither is given.
 */
export const dateRange = (from, to) => {
  if (!from && !to) return null;
  if (from) periodRange("day", from); // throws for a day that does not exist
  if (to) periodRange("day", to);
  if (from && to && from > to) throw new ValidationError("The From date must not be after the To date.");
  return { ...(from && { from }), ...(to && { to }) };
};
