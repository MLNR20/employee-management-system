import { Entity } from "../Entity.js";

/** One cut-off HR pays: the days from `from` to `to` ("YYYY-MM-DD", both included). */
export class PayrollPeriod extends Entity {
  constructor({ from, to, ...entity } = {}) {
    super(entity);
    this.from = from;
    this.to = to;
  }
}
