import { WORKING_HOURS_PER_DAY } from "../../domain/attendance/attendanceRules.js";
import { toMinutes } from "../../domain/shift/shiftTime.js";

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
const DEFAULT_START = "08:00"; // for an employee with no shift
const WEEKDAYS = [1, 2, 3, 4, 5];

/**
 * The attendance records that pay an approved leave: 8 hours for each of its working days, at the rate in
 * force on that day. A working day is one the employee's shift covers (Monday to Friday without a shift) that
 * is not a holiday. A day that already has a record is left alone, so nobody is paid twice for it.
 *
 * Nothing is written here, so that a problem (no rate, say) stops the approval before it changes anything.
 */
export const createPaidLeaveRecords = ({
  attendanceRepository,
  holidayRepository,
  shiftLookup,
  resolveHourlyRate,
  utcOffsetMinutes = 0,
}) => async (request, employee) => {
  const day = (value) => new Date(value).toISOString().slice(0, 10);
  const holidays = holidayRepository ? await holidayRepository.findBetween(day(request.startDate), day(request.endDate)) : [];
  const closed = new Set(holidays.map((holiday) => holiday.date));
  const records = [];

  for (let at = new Date(request.startDate).getTime(); at <= new Date(request.endDate).getTime(); at += MS_PER_DAY) {
    const date = day(at);
    if (closed.has(date)) continue;
    const shift = shiftLookup ? await shiftLookup.effectiveShift(employee.id, date) : null;
    if (!(shift?.workDays ?? WEEKDAYS).includes(new Date(at).getUTCDay())) continue;
    if (await attendanceRepository.findByEmployeeAndDate(employee.id, date)) continue;

    const timeIn = new Date(at + (toMinutes(shift?.startTime ?? DEFAULT_START) - utcOffsetMinutes) * MS_PER_MINUTE);
    records.push({
      employeeId: employee.id,
      date,
      timeIn,
      timeOut: new Date(timeIn.getTime() + WORKING_HOURS_PER_DAY * 60 * MS_PER_MINUTE),
      hoursWorked: WORKING_HOURS_PER_DAY,
      hourlyRate: await resolveHourlyRate(employee, date),
      shiftId: shift?.id ?? null,
      leaveRequestId: request.id,
    });
  }
  return records;
};
