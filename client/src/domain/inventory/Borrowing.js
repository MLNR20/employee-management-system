import { Entity, baseProps } from "../Entity";

/** One time an employee borrowed an item. `returnedAt` is null while they still have it. */
export class Borrowing extends Entity {
  constructor({ itemId, employeeId, borrowedAt, returnedAt = null, ...base } = {}) {
    super(base);
    this.itemId = itemId;
    this.employeeId = employeeId;
    this.borrowedAt = borrowedAt;
    this.returnedAt = returnedAt;
  }

  static fromApi(raw = {}) {
    return new Borrowing({
      ...baseProps(raw),
      itemId: raw.itemId,
      employeeId: raw.employeeId,
      borrowedAt: raw.borrowedAt,
      returnedAt: raw.returnedAt ?? null,
    });
  }
}
