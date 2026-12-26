const SATURDAY = 6;
const SUNDAY = 0;

/**
 * Leave is filed for weekdays only: no Saturday or Sunday may fall anywhere from the first day to the last.
 * The server applies the same rule (server/src/domain/leave/WeekdayLeaveValidator.js).
 */
export class WeekdayLeaveValidator {
  /**
   * The first Saturday or Sunday from `from` to `to` (both included), or null when there is none or a
   * date is still missing. A week holds a weekend, so this looks at no more than six days.
   * @param {string} from "YYYY-MM-DD"
   * @param {string} to "YYYY-MM-DD"
   */
  static firstWeekendDay(from, to) {
    if (!from || !to) return null;
    const last = new Date(to);
    for (const day = new Date(from); day <= last; day.setUTCDate(day.getUTCDate() + 1)) {
      if (day.getUTCDay() === SATURDAY || day.getUTCDay() === SUNDAY) return day;
    }
    return null;
  }

  /** The message to show under the form, or undefined when the range is fine. */
  static error(from, to) {
    const day = WeekdayLeaveValidator.firstWeekendDay(from, to);
    if (!day) return undefined;
    const name = day.getUTCDay() === SATURDAY ? "Saturday" : "Sunday";
    return `Only weekdays can be filed as leave: ${day.toISOString().slice(0, 10)} is a ${name}.`;
  }
}
