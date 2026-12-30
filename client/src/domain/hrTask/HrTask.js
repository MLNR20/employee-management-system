import { Entity, baseProps } from "../Entity";

export const MAX_TITLE_LENGTH = 120;

/** Something HR has to do by a day. A recurring one comes back every month. */
export class HrTask extends Entity {
  constructor({ title, dueDate, isRecurring = false, ...base } = {}) {
    super(base);
    this.title = title;
    this.dueDate = dueDate; // "YYYY-MM-DD"; the first one, for a recurring task
    this.isRecurring = isRecurring;
  }

  static fromApi(raw = {}) {
    return new HrTask({ ...baseProps(raw), title: raw.title, dueDate: raw.dueDate, isRecurring: raw.isRecurring });
  }
}
