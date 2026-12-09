import { Entity, baseProps } from "../Entity";

export class Holiday extends Entity {
  constructor({ date, name, ...base } = {}) {
    super(base);
    this.date = date; // "YYYY-MM-DD"
    this.name = name;
  }

  static fromApi(raw = {}) {
    return new Holiday({ ...baseProps(raw), date: raw.date, name: raw.name });
  }
}
