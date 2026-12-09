import { Entity } from "../Entity.js";
import { segmentMinutes } from "./shiftTime.js";

/**
 * A named working pattern: when the day starts and ends, how long the lunch break is, how late is
 * still on time, and which weekdays it covers. Times are the workplace's local clock, "HH:MM".
 * An end earlier than the start means the shift runs overnight into the next day.
 *
 * A split shift is worked in two parts, startTime to endTime and then splitStartTime to splitEndTime,
 * with unpaid time off between them.
 *
 * `scheduledWorkHours` is worked out from the times whenever a shift is built; it is never stored or
 * taken from a request.
 *
 * A shift is never really removed: `deletedAt` marks it deleted (soft delete) so history that points
 * at it, such as past assignments and attendance, still makes sense.
 */
export class WorkShift extends Entity {
  /**
   * @param {Object} props
   * @param {string} [props.shiftId] GUID, generated for a new shift
   * @param {string} props.name
   * @param {string} props.startTime "HH:MM"
   * @param {string} props.endTime "HH:MM"
   * @param {boolean} [props.isSplitShift]
   * @param {string | null} [props.splitStartTime] "HH:MM", start of the second part of a split shift
   * @param {string | null} [props.splitEndTime] "HH:MM", end of the second part of a split shift
   * @param {number} [props.lunchMinutes] unpaid break length; 60 by default, 0 for a split shift
   * @param {number} [props.graceMinutes] minutes after the start that still count as on time
   * @param {number[]} [props.workDays] weekdays covered, 0 = Sunday ... 6 = Saturday
   * @param {Date | null} [props.deletedAt] set when the shift was deleted
   */
  constructor({
    shiftId = globalThis.crypto.randomUUID(),
    name,
    startTime,
    endTime,
    isSplitShift = false,
    splitStartTime = null,
    splitEndTime = null,
    lunchMinutes = isSplitShift ? 0 : 60,
    graceMinutes = 0,
    workDays = [1, 2, 3, 4, 5],
    deletedAt = null,
    ...base
  } = {}) {
    super(base);
    this.shiftId = shiftId;
    this.name = name;
    this.startTime = startTime;
    this.endTime = endTime;
    this.isSplitShift = isSplitShift;
    this.splitStartTime = splitStartTime;
    this.splitEndTime = splitEndTime;
    this.lunchMinutes = lunchMinutes;
    this.graceMinutes = graceMinutes;
    this.workDays = workDays;
    this.deletedAt = deletedAt;
    // A plain property rather than a getter, so that it is included in API responses.
    this.scheduledWorkHours = WorkShift.computeScheduledWorkHours(this);
  }

  /**
   * Paid hours in one scheduled day: start to end (plus the second part of a split shift), less lunch.
   * Overnight times are counted into the next day. Rounded to 2 decimals.
   * @returns {number | null} null while a time is still missing
   */
  static computeScheduledWorkHours({ startTime, endTime, isSplitShift, splitStartTime, splitEndTime, lunchMinutes = 0 }) {
    const parts = [[startTime, endTime]];
    if (isSplitShift) parts.push([splitStartTime, splitEndTime]);
    if (parts.some(([start, end]) => !start || !end)) return null;

    const scheduled = parts.reduce((total, [start, end]) => total + segmentMinutes(start, end), 0);
    return Math.round((Math.max(0, scheduled - lunchMinutes) / 60) * 100) / 100;
  }
}
