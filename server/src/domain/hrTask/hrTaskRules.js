import { ValidationError } from "../errors.js";
import { isDay } from "../isDay.js";
import { isMissing, pickFields } from "../pickFields.js";

export const MAX_TITLE_LENGTH = 120;

/** Throws ValidationError unless there is a title and a real due date, and any recurring flag is true or false. */
export function assertValidHrTask(input) {
  if (typeof input.title !== "string" || input.title.trim() === "" || isMissing(input.dueDate)) {
    throw new ValidationError("Send all required fields: title, dueDate");
  }
  if (input.title.trim().length > MAX_TITLE_LENGTH) {
    throw new ValidationError(`title can be at most ${MAX_TITLE_LENGTH} characters`);
  }
  if (!isDay(input.dueDate)) throw new ValidationError("dueDate must be a valid date (YYYY-MM-DD)");
  if (input.isRecurring !== undefined && typeof input.isRecurring !== "boolean") {
    throw new ValidationError("isRecurring must be true or false");
  }
}

/** Whitelists the writable fields and trims the title. */
export function pickHrTaskFields(input) {
  const picked = pickFields(input, ["title", "dueDate", "isRecurring", "isActive"]);
  if (typeof picked.title === "string") picked.title = picked.title.trim();
  return picked;
}
