import { HolidayType } from "../holiday/Holiday.js";

// What a day pays on top of hours worked times the hourly rate. These are the Philippine Labor Code's
// minimums, as fractions of a rate. On a holiday, overtime and night work are worked out on the holiday rate.
export const PREMIUMS = Object.freeze({
  overtime: 0.25, // an overtime hour on an ordinary day
  holidayOvertime: 0.3, // an overtime hour on a holiday
  night: 0.1, // an hour between 10 PM and 6 AM
  regularHoliday: 1, // every hour worked on a regular holiday (200% in all)
  specialHoliday: 0.3, // every hour worked on a special non-working day (130% in all)
});

const round2 = (number) => Math.round(number * 100) / 100;

/**
 * One attendance record's pay, in its parts. Overtime and night hours are the whole hours on the record.
 * A day still timed in earns nothing yet.
 *
 * @param {{hoursWorked?: number | null, hourlyRate?: number, overtimeHours?: number, nightHours?: number}} record
 * @param {"regular" | "special" | null} [holidayType] null on a day that is not a holiday
 */
export function dayPay(record, holidayType = null) {
  const hours = record.hoursWorked ?? 0;
  const rate = record.hourlyRate ?? 0;
  // A day of paid leave is not work, so a holiday declared on it later earns no premium.
  if (record.leaveRequestId) holidayType = null;
  const holidayPremium =
    holidayType === null ? 0 : holidayType === HolidayType.SPECIAL ? PREMIUMS.specialHoliday : PREMIUMS.regularHoliday;
  const dayRate = rate * (1 + holidayPremium);
  // Approved overtime counts to the minute and is paid at the employee's assigned rate. Overtime on older
  // records was counted in whole hours from the clock. Either way, never more than the hours paid.
  const approved = record.overtimeRequestIds?.length > 0;
  const overtimeRate = record.overtimeRate ?? rate;
  const overtimeHours = Math.min(record.overtimeHours ?? 0, approved ? hours : Math.floor(hours));
  const nightHours = Math.min(record.nightHours ?? 0, Math.floor(hours));

  const basic = hours * rate + (approved ? overtimeHours * (overtimeRate - rate) : 0);

  const parts = {
    basicPay: round2(basic),
    holidayPay: round2(basic * holidayPremium),
    overtimePay: round2(
      overtimeHours * overtimeRate * (1 + holidayPremium) * (holidayType === null ? PREMIUMS.overtime : PREMIUMS.holidayOvertime)
    ),
    nightPay: round2(nightHours * dayRate * PREMIUMS.night),
  };
  return {
    overtimeHours,
    nightHours,
    ...parts,
    pay: round2(parts.basicPay + parts.holidayPay + parts.overtimePay + parts.nightPay),
  };
}
