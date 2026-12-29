import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";

const formSchema = createEntitySchema({
  jobTitle: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  status: { type: String, required: true, trim: true, default: "Pending" },
  isPublished: { type: Boolean, default: false },
});

const historySchema = createEntitySchema({
  manpowerRequisitionFormId: { type: mongoose.Schema.Types.ObjectId, ref: "manpowerrequisitionforms", required: true },
  notes: { type: String, trim: true, default: "" },
  status: { type: String, required: true, trim: true },
  approvedBy: { type: String, trim: true, default: "" },
});
historySchema.index({ manpowerRequisitionFormId: 1, createdAt: 1 });

export const ManpowerRequisitionFormModel = mongoose.model("manpowerrequisitionforms", formSchema);
export const ManpowerRequisitionFormHistoryModel = mongoose.model("manpowerrequisitionformhistories", historySchema);
