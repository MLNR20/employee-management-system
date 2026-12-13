import { ValidationError } from "../errors.js";
import { isDay } from "../isDay.js";
import { isMissing, pickFields } from "../pickFields.js";
import { HolidayType } from "./Holiday.js";

/** Throws ValidationError unless there is a real date and a name, and any type sent is a known one. */
export function assertValidHoliday(input) {
  if (isMissing(input.date) || isMissing(input.name) || String(input.name).trim() === "") {
    throw new ValidationError("Send all required fields: date, name");
  }
  if (!isDay(input.date)) throw new ValidationError("date must be a valid date (YYYY-MM-DD)");
  if (!isMissing(input.type) && !Object.values(HolidayType).includes(input.type)) {
    throw new ValidationError("type must be regular or special");
  }
}

/** Whitelists the writable fields and trims the name. */
export function pickHolidayFields(input) {
  const picked = pickFields(input, ["date", "name", "type", "isActive"]);
  if (typeof picked.name === "string") picked.name = picked.name.trim();
  if (isMissing(picked.type)) delete picked.type; // blank keeps the stored type, or regular for a new one
  return picked;
}
