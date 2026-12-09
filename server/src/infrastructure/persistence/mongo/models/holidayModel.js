import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";

const holidaysSchema = createEntitySchema({
  date: { type: String, required: true }, // "YYYY-MM-DD"
  name: { type: String, required: true, trim: true },
});

holidaysSchema.index({ date: 1 }, { unique: true });

export const HolidayModel = mongoose.model("holidays", holidaysSchema);
