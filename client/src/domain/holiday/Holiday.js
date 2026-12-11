import { Entity, baseProps } from "../Entity";

export const HOLIDAY_TYPES = [
  { value: "regular", label: "Regular holiday (200%)" },
  { value: "special", label: "Special non-working day (130%)" },
];

export class Holiday extends Entity {
  constructor({ date, name, type = "regular", ...base } = {}) {
    super(base);
    this.date = date; // "YYYY-MM-DD"
    this.name = name;
    this.type = type;
  }

  static fromApi(raw = {}) {
    return new Holiday({ ...baseProps(raw), date: raw.date, name: raw.name, type: raw.type });
  }
}
