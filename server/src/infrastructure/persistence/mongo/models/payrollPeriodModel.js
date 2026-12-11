import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";

const payrollPeriodsSchema = createEntitySchema({
  from: { type: String, required: true }, // "YYYY-MM-DD"
  to: { type: String, required: true }, // "YYYY-MM-DD"
});

payrollPeriodsSchema.index({ from: 1 }, { unique: true });

export const PayrollPeriodModel = mongoose.model("payrollperiods", payrollPeriodsSchema);
