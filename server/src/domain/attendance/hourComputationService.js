// Hour computation: the one place that turns time records into hours worked, overtime and holiday
// work. Attendance uses it for a day's hours worked and the rest of the daily time record; shift
// assignments use it for their totals.

import { segmentMinutes, toMinutes } from "../shift/shiftTime.js";

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MINUTES_PER_DAY = 24 * 60;

// Night work, which earns the night differential, is 10 PM to 6 AM on the workplace clock.
const NIGHT_FROM_MINUTES = 22 * 60;
const NIGHT_TO_MINUTES = 6 * 60;

// The lunch allowed on a day with no shift.
const STANDARD_LUNCH_MINUTES = 60;

const round2 = (number) => Math.round(number * 100) / 100;

/** Hours between time in and time out, less the lunch break. Null while still timed in. */
export function computeHoursWorked({ timeIn, lunchOut, lunchIn, timeOut }) {
  if (!timeIn || !timeOut) return null;

  let ms = new Date(timeOut) - new Date(timeIn);
  if (lunchOut && lunchIn) ms -= new Date(lunchIn) - new Date(lunchOut);

  return round2(ms / MS_PER_HOUR);
}

/** The hours the shift asks for on a "YYYY-MM-DD" day: none on a weekday it does not cover. */
export function scheduledHoursOn(shift, day) {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return shift.workDays.includes(weekday) ? shift.scheduledWorkHours : 0;
}

/** Hours worked beyond the scheduled ones. Working short is not negative overtime. */
export const computeOvertimeHours = (hoursWorked, scheduledHours) => round2(Math.max(0, hoursWorked - scheduledHours));

/** How many of the minutes from `from` to `to`, counted from some local midnight, are night time. */
function nightMinutesIn(from, to) {
  const nightLength = MINUTES_PER_DAY - NIGHT_FROM_MINUTES + NIGHT_TO_MINUTES;

  let total = 0;
  // Each night starts at 10 PM of one day; begin with the night that began the day before `from`.
  for (
    let night = (Math.floor(from / MINUTES_PER_DAY) - 1) * MINUTES_PER_DAY + NIGHT_FROM_MINUTES;
    night < to;
    night += MINUTES_PER_DAY
  ) {
    total += Math.max(0, Math.min(to, night + nightLength) - Math.max(from, night));
  }
  return total;
}

/** An instant as minutes on the workplace clock, counted from 1970. */
const localMinutes = (instant, utcOffsetMinutes) => new Date(instant).getTime() / MS_PER_MINUTE + utcOffsetMinutes;

/** Minutes from the shift's start to its scheduled end (the end of the second part of a split shift). */
const shiftSpanMinutes = (shift) =>
  shift.isSplitShift
    ? segmentMinutes(shift.startTime, shift.splitStartTime) + segmentMinutes(shift.splitStartTime, shift.splitEndTime)
    : segmentMinutes(shift.startTime, shift.endTime);

/** Whether any of the shift's scheduled hours are at night. */
export function isNightShift(shift) {
  const parts = [[shift.startTime, shift.endTime]];
  if (shift.isSplitShift) parts.push([shift.splitStartTime, shift.splitEndTime]);
  return parts.some(([start, end]) => nightMinutesIn(toMinutes(start), toMinutes(start) + segmentMinutes(start, end)) > 0);
}

/**
 * When the shift that was clocked into was due to end, in local minutes. A late time in after midnight
 * still belongs to the overnight shift that began the evening before.
 */
function shiftEndFor(shift, date, timeIn, utcOffsetMinutes) {
  const midnight = Date.parse(`${date}T00:00:00Z`) / MS_PER_MINUTE;
  const endToday = midnight + toMinutes(shift.startTime) + shiftSpanMinutes(shift);
  const endYesterday = endToday - MINUTES_PER_DAY;
  return localMinutes(timeIn, utcOffsetMinutes) < endYesterday ? endYesterday : endToday;
}

/** When the record's shift was due to end, or null without a shift or on a day it does not cover. */
export function scheduledEndOf(record, shift, utcOffsetMinutes = 0) {
  if (!shift || scheduledHoursOn(shift, record.date) === 0) return null;
  return new Date((shiftEndFor(shift, record.date, record.timeIn, utcOffsetMinutes) - utcOffsetMinutes) * MS_PER_MINUTE);
}

/**
 * One for every full hour between the shift's scheduled end and the time out. On a day the shift does
 * not cover there is no scheduled end, so every full hour worked counts. Without a shift there is none.
 */
function overtimeHoursFor(record, shift, utcOffsetMinutes) {
  if (!shift) return 0;
  if (scheduledHoursOn(shift, record.date) === 0) return Math.floor(computeHoursWorked(record));

  const past = localMinutes(record.timeOut, utcOffsetMinutes) - shiftEndFor(shift, record.date, record.timeIn, utcOffsetMinutes);
  return Math.max(0, Math.floor(past / 60));
}

/** The unpaid break a day allows: the shift's lunch, plus the gap between the parts of a split shift. */
const allowedBreakMinutes = (shift) => {
  if (!shift) return STANDARD_LUNCH_MINUTES;
  const gap = shift.isSplitShift ? segmentMinutes(shift.endTime, shift.splitStartTime) : 0;
  return shift.lunchMinutes + gap;
};

/**
 * The parts of a daily time record that follow from its times, shift and day. Hours are whole: they count
 * only once completed. Overtime and night hours are 0 until the employee has timed out.
 *
 * `nightDifferential` is true for anyone on a night shift, from the moment they time in, and for anyone
 * who worked at night whatever their shift.
 *
 * @param {{date: string, timeIn: Date, lunchOut?: Date, lunchIn?: Date, timeOut?: Date}} record
 * @param {Object} [context]
 * @param {import("../shift/WorkShift").WorkShift | null} [context.shift] the shift of that day
 * @param {boolean} [context.isHoliday] whether the day is in the holiday table
 * @param {number} [context.utcOffsetMinutes] the workplace clock
 */
export function computeDayDetails(record, { shift = null, isHoliday = false, utcOffsetMinutes = 0 } = {}) {
  const { timeIn, lunchOut, lunchIn, timeOut } = record;
  const tookLunch = Boolean(lunchOut && lunchIn);
  const lunchTime = tookLunch ? Math.round((new Date(lunchIn) - new Date(lunchOut)) / MS_PER_MINUTE) : 0;

  let overtimeHours = 0;
  let nightMinutes = 0;
  if (timeIn && timeOut) {
    overtimeHours = overtimeHoursFor(record, shift, utcOffsetMinutes);

    const stretches = tookLunch ? [[timeIn, lunchOut], [lunchIn, timeOut]] : [[timeIn, timeOut]];
    nightMinutes = stretches.reduce(
      (sum, [from, to]) => sum + nightMinutesIn(localMinutes(from, utcOffsetMinutes), localMinutes(to, utcOffsetMinutes)),
      0
    );
  }

  return {
    isHoliday,
    overtimeHours,
    nightHours: Math.floor(nightMinutes / 60),
    nightDifferential: nightMinutes > 0 || Boolean(shift && isNightShift(shift)),
    lunchTime,
    overbreak: Math.max(0, lunchTime - allowedBreakMinutes(shift)),
  };
}

/**
 * Hours, overtime and holiday work for finished days on one shift. On a day the shift does not cover,
 * every hour worked is overtime. Records that are not timed out yet are left out.
 *
 * @param {Array<{date: string, timeIn: Date, lunchOut?: Date, lunchIn?: Date, timeOut?: Date}>} records
 * @param {import("../shift/WorkShift").WorkShift} shift
 * @param {Set<string>} [holidays] "YYYY-MM-DD" days that are holidays
 */
export function computeShiftHours(records, shift, holidays = new Set()) {
  const days = records
    .filter((record) => record.timeOut)
    .map((record) => {
      const hoursWorked = computeHoursWorked(record);
      return {
        date: record.date,
        hoursWorked,
        overtimeHours: computeOvertimeHours(hoursWorked, scheduledHoursOn(shift, record.date)),
        isHoliday: holidays.has(record.date),
      };
    });

  const total = (field) => round2(days.reduce((sum, day) => sum + day[field], 0));
  return { hoursWorked: total("hoursWorked"), overtimeHours: total("overtimeHours"), days };
}
