import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";
import { PunchSource, PunchType } from "../../../../domain/attendance/Punch.js";

const punchesSchema = createEntitySchema({
  attendanceId: { type: mongoose.Schema.Types.ObjectId, ref: "attendances", required: true },
  punchType: { type: String, required: true, enum: Object.values(PunchType) },
  punchTimestamp: { type: Date, required: true },
  punchSource: { type: String, enum: Object.values(PunchSource), default: PunchSource.WEB },
});

punchesSchema.index({ attendanceId: 1, punchTimestamp: 1 });

export const PunchModel = mongoose.model("punches", punchesSchema);
