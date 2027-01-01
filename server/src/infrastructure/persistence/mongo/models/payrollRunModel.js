import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";

// A generated payroll is a snapshot of one period, so its lines are stored just as they were worked out.
const payrollRunsSchema = createEntitySchema({
  from: { type: String, required: true }, // "YYYY-MM-DD"
  to: { type: String, required: true }, // "YYYY-MM-DD"
  generatedAt: { type: Date, required: true },
  generatedBy: { type: String, default: null }, // administrator id
  totals: { type: mongoose.Schema.Types.Mixed, required: true },
  lines: { type: [mongoose.Schema.Types.Mixed], default: [] },
});

payrollRunsSchema.index({ from: 1, to: 1 }, { unique: true });

export const PayrollRunModel = mongoose.model("payrollruns", payrollRunsSchema);
