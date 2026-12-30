import mongoose from "mongoose";
import { MongoRepository } from "./MongoRepository.js";
import {
  ManpowerRequisitionForm,
  ManpowerRequisitionFormHistory,
  ManpowerRequisitionStep,
} from "../../../domain/manpower/ManpowerRequisitionForm.js";
import {
  ManpowerRequisitionFormHistoryModel,
  ManpowerRequisitionFormModel,
  ManpowerRequisitionStepModel,
} from "./models/manpowerRequisitionModels.js";
import { toBaseProps } from "./models/baseSchema.js";

const isValid = (id) => mongoose.isValidObjectId(id);

const toForm = (doc) =>
  new ManpowerRequisitionForm({
    ...toBaseProps(doc),
    requestedBy: String(doc.requestedBy),
    jobTitle: doc.jobTitle,
    description: doc.description,
    status: doc.status,
    isPublished: doc.isPublished,
  });

const toStep = (doc) =>
  new ManpowerRequisitionStep({
    ...toBaseProps(doc),
    formId: String(doc.formId),
    approverId: String(doc.approverId),
    status: doc.status,
    notes: doc.notes ?? "",
    description: doc.description ?? "",
  });

const toHistory = (doc) =>
  new ManpowerRequisitionFormHistory({
    ...toBaseProps(doc),
    manpowerRequisitionFormId: String(doc.manpowerRequisitionFormId),
    notes: doc.notes ?? "",
    status: doc.status,
    approvedBy: doc.approvedBy ?? "",
  });

export class MongoManpowerRequisitionFormRepository extends MongoRepository {
  constructor() {
    super({ model: ManpowerRequisitionFormModel, toEntity: toForm });
  }

  async findByRequester(employeeId) {
    if (!isValid(employeeId)) return [];
    const docs = await ManpowerRequisitionFormModel.find({ requestedBy: employeeId }).lean();
    return docs.map(toForm);
  }

  async findByStatus(status) {
    const docs = await ManpowerRequisitionFormModel.find({ status }).lean();
    return docs.map(toForm);
  }

  async transition(id, from, changes) {
    if (!isValid(id)) return null;
    // Matching on the current status makes the change atomic: only one caller can win.
    const doc = await ManpowerRequisitionFormModel.findOneAndUpdate({ _id: id, status: from }, changes, {
      returnDocument: "after",
      runValidators: true,
    }).lean();
    return doc ? toForm(doc) : null;
  }
}

export class MongoManpowerRequisitionStepRepository extends MongoRepository {
  constructor() {
    super({ model: ManpowerRequisitionStepModel, toEntity: toStep });
  }

  async findByFormId(formId) {
    if (!isValid(formId)) return [];
    const docs = await ManpowerRequisitionStepModel.find({ formId }).sort({ createdAt: 1 }).lean();
    return docs.map(toStep);
  }

  async findByApprover(employeeId) {
    if (!isValid(employeeId)) return [];
    const docs = await ManpowerRequisitionStepModel.find({ approverId: employeeId }).lean();
    return docs.map(toStep);
  }
}

export class MongoManpowerRequisitionFormHistoryRepository extends MongoRepository {
  constructor() {
    super({ model: ManpowerRequisitionFormHistoryModel, toEntity: toHistory });
  }

  async findByFormId(formId) {
    if (!isValid(formId)) return [];
    const docs = await ManpowerRequisitionFormHistoryModel.find({ manpowerRequisitionFormId: formId })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    return docs.map(toHistory);
  }
}
