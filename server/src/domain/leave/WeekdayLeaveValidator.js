import { ValidationError } from "../errors.js";

const SATURDAY = 6;
const SUNDAY = 0;

/**
 * Leave is filed for weekdays only: no Saturday or Sunday may fall anywhere from the first day to the last.
 * The forms apply the same rule (client/src/validation/WeekdayLeaveValidator.js).
 */
export class WeekdayLeaveValidator {
  /**
   * The first Saturday or Sunday from `from` to `to` (both included), or null when there is none.
   * A week holds a weekend, so this looks at no more than six days however long the range is.
   * @param {Date} from UTC midnight
   * @param {Date} to UTC midnight
   */
  static firstWeekendDay(from, to) {
    for (const day = new Date(from); day <= to; day.setUTCDate(day.getUTCDate() + 1)) {
      if (day.getUTCDay() === SATURDAY || day.getUTCDay() === SUNDAY) return day;
    }
    return null;
  }

  /** Throws ValidationError when the range takes in a weekend. */
  static validate(from, to) {
    const day = WeekdayLeaveValidator.firstWeekendDay(from, to);
    if (!day) return;
    const name = day.getUTCDay() === SATURDAY ? "Saturday" : "Sunday";
    throw new ValidationError(
      `Only weekdays can be filed as leave: ${day.toISOString().slice(0, 10)} is a ${name}`
    );
  }
}
