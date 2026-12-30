import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";

const hrTasksSchema = createEntitySchema({
  title: { type: String, required: true, trim: true },
  dueDate: { type: String, required: true }, // "YYYY-MM-DD"
  isRecurring: { type: Boolean, default: false },
});

export const HrTaskModel = mongoose.model("hrtasks", hrTasksSchema);
