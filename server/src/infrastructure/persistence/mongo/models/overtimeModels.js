import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";
import { softDeletePlugin } from "./softDelete.js";
import { OvertimeRequestStatus } from "../../../../domain/overtime/OvertimeRequest.js";

const ref = (model, extra = {}) => ({ type: mongoose.Schema.Types.ObjectId, ref: model, ...extra });

const overtimeRequestSchema = createEntitySchema({
  employeeId: ref("employees", { required: true }),
  shiftScheduleId: ref("shiftassignments", { default: null }),
  approvedBy: ref("employees", { default: null }),
  isApproved: { type: String, enum: Object.values(OvertimeRequestStatus), default: OvertimeRequestStatus.PENDING },
  dateOfRequest: { type: String, required: true }, // "YYYY-MM-DD"
  requestDayOfOvertime: { type: String, required: true },
  startOvertime: { type: Date, required: true },
  endOvertime: { type: Date, required: true },
  description: { type: String, trim: true, default: "" },
});
overtimeRequestSchema.plugin(softDeletePlugin);
overtimeRequestSchema.index({ employeeId: 1, requestDayOfOvertime: 1 });

const feedbackSchema = createEntitySchema({
  overtimeRequestId: ref("overtimerequests", { required: true }),
  notes: { type: String, required: true, trim: true },
});
feedbackSchema.index({ overtimeRequestId: 1 });

export const OvertimeRequestModel = mongoose.model("overtimerequests", overtimeRequestSchema);
export const OvertimeRequestFeedbackModel = mongoose.model("overtimerequestfeedbacks", feedbackSchema);
