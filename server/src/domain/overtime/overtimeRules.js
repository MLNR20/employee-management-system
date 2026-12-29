import { ValidationError } from "../errors.js";
import { parseDateOnly } from "../leave/leaveRequestRules.js";
import { localDay } from "../attendance/localTime.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DESCRIPTION = 1000;

const instant = (value, field) => {
  const date = typeof value === "string" || value instanceof Date ? new Date(value) : new Date(NaN);
  if (Number.isNaN(date.getTime())) throw new ValidationError(`${field} must be a valid date and time`);
  return date;
};

const day = (value, field) => {
  if (!parseDateOnly(value)) throw new ValidationError(`${field} must be a real date written as YYYY-MM-DD`);
  return value;
};

/**
 * The fields of an overtime request an employee writes, checked. `today` fills in the date of the request.
 * The overtime starts on its working day, or the morning after it for a shift that runs past midnight.
 */
export function readOvertimeRequest(input, { today, utcOffsetMinutes = 0 }) {
  const requestDayOfOvertime = day(input.requestDayOfOvertime, "requestDayOfOvertime");
  const startOvertime = instant(input.startOvertime, "startOvertime");
  const endOvertime = instant(input.endOvertime, "endOvertime");
  if (!(startOvertime < endOvertime)) throw new ValidationError("startOvertime must be before endOvertime");
  if (endOvertime - startOvertime > DAY_MS) throw new ValidationError("Overtime cannot be longer than 24 hours");

  const startDay = localDay(startOvertime, utcOffsetMinutes);
  const nextDay = new Date(Date.parse(requestDayOfOvertime) + DAY_MS).toISOString().slice(0, 10);
  if (startDay !== requestDayOfOvertime && startDay !== nextDay) {
    throw new ValidationError("The overtime must start on the requested day (or the morning after a night shift)");
  }

  const description = input.description ?? "";
  if (typeof description !== "string" || description.length > MAX_DESCRIPTION) {
    throw new ValidationError(`description must be text of at most ${MAX_DESCRIPTION} characters`);
  }

  return {
    dateOfRequest: input.dateOfRequest ? day(input.dateOfRequest, "dateOfRequest") : today,
    requestDayOfOvertime,
    startOvertime,
    endOvertime,
    description: description.trim(),
  };
}
