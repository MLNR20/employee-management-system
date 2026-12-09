// Hour computation: the one place that turns time records into hours worked, overtime and holiday
// work. Attendance uses it for a day's hours worked; shift assignments use it for their totals.

const MS_PER_HOUR = 60 * 60 * 1000;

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
