import { ValidationError } from "../../domain/errors.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const manila = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });

/** The Philippine calendar date ("YYYY-MM-DD") of a value, whatever its time of day. A date written so stays as it is. */
export const manilaDay = (value) =>
  typeof value === "string" && DATE_ONLY.test(value) ? value : manila.format(new Date(value));

/**
 * Philippine holidays are not leave days: nobody files leave on one. Holidays are the ones in the holiday
 * table, each on an exact date (the table has no yearly-repeating ones).
 */
export class HolidayLeaveValidator {
  /** @param {import("../../domain/interfaces/HolidayRepository").HolidayRepository} [holidayRepository] none means no holidays */
  constructor(holidayRepository) {
    this.holidayRepository = holidayRepository;
  }

  /** The active holidays from `dateFrom` to `dateTo`, both included, oldest first. */
  async findHolidays(dateFrom, dateTo) {
    if (!this.holidayRepository) return [];
    const holidays = await this.holidayRepository.findBetween(manilaDay(dateFrom), manilaDay(dateTo));
    return holidays.filter((holiday) => holiday.isActive !== false).sort((a, b) => a.date.localeCompare(b.date));
  }

  /** Throws ValidationError naming every holiday the range takes in. */
  async validate({ dateFrom, dateTo }) {
    const holidays = await this.findHolidays(dateFrom, dateTo);
    if (holidays.length) {
      const named = holidays.map((holiday) => `${holiday.date} (${holiday.name})`).join(", ");
      throw new ValidationError(`Leave cannot be filed on a holiday: ${named}`);
    }
  }

  /** The days of the range that count as leave: every calendar day in it that is not a holiday. */
  async countLeaveDays(dateFrom, dateTo) {
    const closed = new Set((await this.findHolidays(dateFrom, dateTo)).map((holiday) => holiday.date));
    let days = 0;
    const last = Date.parse(manilaDay(dateTo));
    for (let at = Date.parse(manilaDay(dateFrom)); at <= last; at += DAY_MS) {
      if (!closed.has(new Date(at).toISOString().slice(0, 10))) days++;
    }
    return days;
  }
}
