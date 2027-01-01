import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";

const taxTableSchema = createEntitySchema({
  annualFrom: { type: Number, required: true, min: 0, unique: true },
  percent: { type: Number, required: true, min: 0, max: 100 },
});

export const TaxTableModel = mongoose.model("taxtables", taxTableSchema);
