import { Entity } from "../Entity.js";

export const PunchType = Object.freeze({
  CLOCK_IN: "ClockIn",
  CLOCK_OUT: "ClockOut",
  BREAK_START: "BreakStart",
  BREAK_END: "BreakEnd",
  LUNCH_START: "LunchStart",
  LUNCH_END: "LunchEnd",
});

export const PunchSource = Object.freeze({ BIOMETRIC: "Biometric", MOBILE: "Mobile", WEB: "Web" });

/**
 * One press of the clock on an attendance record. A corrected time deactivates the old punch and adds a
 * new one, so what was first recorded can still be seen.
 */
export class Punch extends Entity {
  constructor({ attendanceId, punchType, punchTimestamp, punchSource = PunchSource.WEB, ...base } = {}) {
    super(base);
    this.attendanceId = attendanceId;
    this.punchType = punchType;
    this.punchTimestamp = punchTimestamp;
    this.punchSource = punchSource;
  }
}
