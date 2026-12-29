import { Entity } from "../Entity.js";

/**
 * One employee's working day: when they timed in, went to lunch and came back, and timed out.
 * The hourly rate is copied onto the record at time in, so a later raise never rewrites what a
 * past day was worth. `hoursWorked` stays null until the employee has timed out.
 */
export class Attendance extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.employeeId
   * @param {string} props.date the working day, "YYYY-MM-DD" (UTC), taken from timeIn
   * @param {Date} props.timeIn
   * @param {Date | null} [props.lunchOut]
   * @param {Date | null} [props.lunchIn]
   * @param {Date | null} [props.timeOut]
   * @param {number} props.hourlyRate rate in force when the employee timed in
   * @param {number | null} [props.hoursWorked] time in to time out, less the lunch break
   * @param {string | null} [props.shiftId] the shift the employee was on that day, when they had one
   * @param {number} [props.lateMinutes] minutes late at time in, 0 when on time or without a shift
   * @param {boolean} [props.isHoliday] whether the working day is on the holiday calendar
   * @param {number} [props.overtimeHours] completed hours past the shift's scheduled end
   * @param {number} [props.nightHours] completed hours worked between 10 PM and 6 AM
   * @param {boolean} [props.nightDifferential] true on a night shift, or when any of the work was at night
   * @param {number} [props.lunchTime] minutes out to lunch
   * @param {number} [props.overbreak] minutes of lunch beyond what the day allows
   */
  constructor({
    employeeId,
    date,
    timeIn,
    lunchOut = null,
    lunchIn = null,
    timeOut = null,
    hourlyRate,
    hoursWorked = null,
    leaveRequestId = null,
    autoStoppedAt = null,
    payableUntil = null,
    actualTimeOut = null,
    overtimeRequestIds = [],
    overtimeRate = null,
    shiftId = null,
    lateMinutes = 0,
    isHoliday = false,
    overtimeHours = 0,
    nightHours = 0,
    nightDifferential = false,
    lunchTime = 0,
    overbreak = 0,
    ...base
  } = {}) {
    super(base);
    this.employeeId = employeeId;
    this.date = date;
    this.timeIn = timeIn;
    this.lunchOut = lunchOut;
    this.lunchIn = lunchIn;
    this.timeOut = timeOut;
    this.hourlyRate = hourlyRate;
    this.hoursWorked = hoursWorked;
    this.leaveRequestId = leaveRequestId; // the approved leave this day pays, else null
    this.payableUntil = payableUntil; // clocked time after this is not paid, until HR corrects the record
    this.actualTimeOut = actualTimeOut; // when they really timed out, if that was past the cap
    this.overtimeRequestIds = overtimeRequestIds; // the approved requests behind overtimeHours
    this.overtimeRate = overtimeRate; // the assigned rate overtime is paid at
    this.autoStoppedAt = autoStoppedAt; // when the system closed it for the employee, else null
    this.shiftId = shiftId;
    this.lateMinutes = lateMinutes;
    this.isHoliday = isHoliday;
    this.overtimeHours = overtimeHours;
    this.nightHours = nightHours;
    this.nightDifferential = nightDifferential;
    this.lunchTime = lunchTime;
    this.overbreak = overbreak;
  }
}
