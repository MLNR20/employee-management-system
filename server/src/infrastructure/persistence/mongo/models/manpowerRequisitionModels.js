import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";
import {
  ManpowerRequisitionStatus,
  ManpowerRequisitionStepStatus,
} from "../../../../domain/manpower/ManpowerRequisitionForm.js";

const ref = (model, extra = {}) => ({ type: mongoose.Schema.Types.ObjectId, ref: model, ...extra });

const formSchema = createEntitySchema({
  requestedBy: ref("employees", { required: true }),
  jobTitle: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  status: {
    type: String,
    required: true,
    enum: Object.values(ManpowerRequisitionStatus),
    default: ManpowerRequisitionStatus.PENDING_HR,
  },
  isPublished: { type: Boolean, default: false },
});
formSchema.index({ requestedBy: 1, createdAt: -1 });
formSchema.index({ status: 1 });

const stepSchema = createEntitySchema({
  formId: ref("manpowerrequisitionforms", { required: true }),
  approverId: ref("employees", { required: true }),
  status: { type: String, required: true, enum: Object.values(ManpowerRequisitionStepStatus) },
  notes: { type: String, trim: true, default: "" },
  description: { type: String, trim: true, default: "" },
});
stepSchema.index({ formId: 1, createdAt: 1 });
stepSchema.index({ approverId: 1 });

const historySchema = createEntitySchema({
  manpowerRequisitionFormId: ref("manpowerrequisitionforms", { required: true }),
  notes: { type: String, trim: true, default: "" },
  status: { type: String, required: true, trim: true },
  approvedBy: { type: String, trim: true, default: "" },
});
historySchema.index({ manpowerRequisitionFormId: 1, createdAt: 1 });

export const ManpowerRequisitionFormModel = mongoose.model("manpowerrequisitionforms", formSchema);
export const ManpowerRequisitionStepModel = mongoose.model("manpowerrequisitionsteps", stepSchema);
export const ManpowerRequisitionFormHistoryModel = mongoose.model("manpowerrequisitionformhistories", historySchema);
