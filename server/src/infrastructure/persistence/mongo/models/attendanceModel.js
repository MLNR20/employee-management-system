import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";

const wholeNumber = {
  type: Number,
  default: 0,
  min: 0,
  validate: { validator: Number.isInteger, message: "{PATH} must be a whole number" },
};

const attendancesSchema = createEntitySchema({
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "employees", required: true },
  // The working day as "YYYY-MM-DD" (UTC), taken from timeIn.
  date: { type: String, required: true },
  timeIn: { type: Date, required: true },
  lunchOut: { type: Date, default: null },
  lunchIn: { type: Date, default: null },
  timeOut: { type: Date, default: null },
  // Copied from the employee at time in, so later raises do not change past days.
  hourlyRate: { type: Number, required: true, min: 0 },
  hoursWorked: { type: Number, default: null, min: 0 },
  // Set on a record that pays a day of approved leave rather than a day at work.
  leaveRequestId: { type: mongoose.Schema.Types.ObjectId, ref: "leaverequests", default: null },
  // Set when the employee never timed out and the system closed the record.
  autoStoppedAt: { type: Date, default: null },
  // Clocked time past this is not paid; cleared when HR corrects the times.
  payableUntil: { type: Date, default: null },
  actualTimeOut: { type: Date, default: null },
  // Overtime comes from approved requests only: which ones, and the rate it is paid at.
  overtimeRequestIds: { type: [String], default: [] },
  overtimeRate: { type: Number, default: null, min: 0 },
  // Worked out at time in from the employee's shift; never set by a request.
  shiftId: { type: mongoose.Schema.Types.ObjectId, ref: "workshifts", default: null },
  lateMinutes: { type: Number, default: 0, min: 0 },
  // The rest of the daily time record, worked out from the times, the shift and the holiday calendar.
  isHoliday: { type: Boolean, default: false },
  overtimeHours: wholeNumber,
  nightHours: wholeNumber,
  nightDifferential: { type: Boolean, default: false },
  lunchTime: wholeNumber, // minutes
  overbreak: wholeNumber, // minutes
});

// One record per employee per day. A write that races a second time in fails here.
attendancesSchema.index({ employeeId: 1, date: 1 }, { unique: true });
attendancesSchema.index({ employeeId: 1, timeOut: 1 });

export const AttendanceModel = mongoose.model("attendances", attendancesSchema);
