import { ValidationError } from "../errors.js";
import { isMissing, pickFields } from "../pickFields.js";
import { segmentMinutes, toMinutes } from "./shiftTime.js";

export { toMinutes };

const REQUIRED = ["name", "startTime", "endTime"];
const SPLIT_TIMES = ["splitStartTime", "splitEndTime"];
const ALLOWED = [...REQUIRED, "isSplitShift", ...SPLIT_TIMES, "lunchMinutes", "graceMinutes", "workDays", "isActive"];

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

const isWholeNumber = (value) => Number.isInteger(Number(value)) && !isMissing(value);

const assertTime = (input, field) => {
  if (!TIME.test(String(input[field]))) throw new ValidationError(`${field} must be a time like 08:30 (24-hour)`);
};

/**
 * A split shift needs both times of its second part, which must start after the first part ends (with
 * a gap) and finish within 24 hours of the shift's start.
 */
function assertValidSplit(input) {
  const { isSplitShift, startTime, endTime, splitStartTime, splitEndTime } = input;

  if (isSplitShift !== undefined && typeof isSplitShift !== "boolean") {
    throw new ValidationError("isSplitShift must be true or false");
  }
  if (!isSplitShift) {
    // On an update that turns the split off the old times are still there, and are cleared on saving.
    if (isSplitShift === undefined && SPLIT_TIMES.some((field) => !isMissing(input[field]))) {
      throw new ValidationError("Send isSplitShift: true with splitStartTime and splitEndTime");
    }
    return;
  }

  if (SPLIT_TIMES.some((field) => isMissing(input[field]))) {
    throw new ValidationError("A split shift needs splitStartTime and splitEndTime");
  }
  for (const field of SPLIT_TIMES) assertTime(input, field);
  if (splitStartTime === splitEndTime) throw new ValidationError("splitStartTime and splitEndTime cannot be the same");

  const secondStart = segmentMinutes(startTime, splitStartTime); // minutes after the shift's start
  if (secondStart <= segmentMinutes(startTime, endTime) || secondStart + segmentMinutes(splitStartTime, splitEndTime) > 24 * 60) {
    throw new ValidationError("The second part of a split shift must come after the first, with a gap, within 24 hours");
  }
}

/**
 * Throws ValidationError unless the shift is complete: a name, start and end as "HH:MM" that are not
 * the same moment, a lunch of 0 to 240 minutes, a grace of 0 to 120 minutes, and at least one
 * weekday (0 to 6, none repeated). A split shift also needs a valid second part.
 */
export function assertValidShift(input) {
  if (REQUIRED.some((field) => isMissing(input[field]) || (typeof input[field] === "string" && input[field].trim() === ""))) {
    throw new ValidationError("Send all required fields: name, startTime, endTime");
  }

  for (const field of ["startTime", "endTime"]) assertTime(input, field);
  if (input.startTime === input.endTime) throw new ValidationError("startTime and endTime cannot be the same");
  assertValidSplit(input);

  const ranges = [
    ["lunchMinutes", 240],
    ["graceMinutes", 120],
  ];
  for (const [field, max] of ranges) {
    if (isMissing(input[field])) continue;
    if (!isWholeNumber(input[field]) || Number(input[field]) < 0 || Number(input[field]) > max) {
      throw new ValidationError(`${field} must be a whole number from 0 to ${max}`);
    }
  }

  if (input.workDays !== undefined) {
    const days = input.workDays;
    const valid =
      Array.isArray(days) &&
      days.length > 0 &&
      days.every((day) => WEEKDAYS.includes(day)) &&
      new Set(days).size === days.length;
    if (!valid) throw new ValidationError("workDays must list at least one weekday, 0 (Sunday) to 6 (Saturday), once each");
  }
}

/**
 * Whitelists the writable fields, trims the name and keeps the weekdays sorted. Turning the split off
 * clears the second part's times; a split shift with no lunch given has none.
 */
export function pickShiftFields(input) {
  const picked = pickFields(input, ALLOWED);
  if (typeof picked.name === "string") picked.name = picked.name.trim();
  for (const field of ["lunchMinutes", "graceMinutes"]) {
    if (field in picked) picked[field] = isMissing(picked[field]) ? undefined : Number(picked[field]);
  }
  if (picked.isSplitShift === false) {
    for (const field of SPLIT_TIMES) picked[field] = null;
  }
  if (picked.isSplitShift && picked.lunchMinutes === undefined) picked.lunchMinutes = 0;
  if (picked.workDays) picked.workDays = [...picked.workDays].sort((a, b) => a - b);
  return picked;
}

/** What makes two names the same: case and surrounding spaces do not count. */
export const nameKey = (name) => String(name).trim().toLowerCase();

/**
 * What makes two schedules the same: start, end, lunch, weekdays and, for a split shift, its second part. The name and the grace period do
 * not count, so a second shift with identical hours under a different name is still a duplicate.
 */
export const scheduleKey = ({
  startTime,
  endTime,
  isSplitShift,
  splitStartTime,
  splitEndTime,
  lunchMinutes = 60,
  workDays = [1, 2, 3, 4, 5],
}) => {
  const split = isSplitShift ? `-${splitStartTime}-${splitEndTime}` : ""; // keys of other shifts stay as stored
  return `${startTime}-${endTime}-${Number(lunchMinutes)}-${[...workDays].sort((a, b) => a - b).join(",")}${split}`;
};
