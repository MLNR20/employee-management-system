import { Entity } from "../Entity.js";

/** A day that is a holiday, so that work on it can be told apart. */
export class Holiday extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.date "YYYY-MM-DD"
   * @param {string} props.name
   */
  constructor({ date, name, ...base } = {}) {
    super(base);
    this.date = date;
    this.name = name;
  }
}
