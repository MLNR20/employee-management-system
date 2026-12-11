import { Entity } from "../Entity.js";

/** A regular holiday and a special non-working day are paid differently (see payroll/premiumRules). */
export const HolidayType = Object.freeze({ REGULAR: "regular", SPECIAL: "special" });

/** A day that is a holiday, so that work on it can be told apart. */
export class Holiday extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.date "YYYY-MM-DD"
   * @param {string} props.name
   * @param {"regular" | "special"} [props.type] regular unless said otherwise
   */
  constructor({ date, name, type = HolidayType.REGULAR, ...base } = {}) {
    super(base);
    this.date = date;
    this.name = name;
    this.type = type;
  }
}
