import { Entity } from "../Entity.js";

/** Something HR has to do by a day. Only administrators see these. */
export class HrTask extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.title
   * @param {string} props.dueDate "YYYY-MM-DD"; the first one, for a recurring task
   * @param {boolean} [props.isRecurring] whether it comes back every month
   */
  constructor({ title, dueDate, isRecurring = false, ...base } = {}) {
    super(base);
    this.title = title;
    this.dueDate = dueDate;
    this.isRecurring = isRecurring;
  }
}
