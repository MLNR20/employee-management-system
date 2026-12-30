import mongoose from "mongoose";
import { MongoRepository } from "./MongoRepository.js";
import { OvertimeRequest, OvertimeRequestFeedback, OvertimeRequestStatus } from "../../../domain/overtime/OvertimeRequest.js";
import { OvertimeRequestModel, OvertimeRequestFeedbackModel } from "./models/overtimeModels.js";
import { toBaseProps } from "./models/baseSchema.js";

const isValid = (id) => mongoose.isValidObjectId(id);
const optionalId = (value) => (value ? String(value) : null);

const toRequest = (doc) =>
  new OvertimeRequest({
    ...toBaseProps(doc),
    employeeId: String(doc.employeeId),
    shiftScheduleId: optionalId(doc.shiftScheduleId),
    approvedBy: optionalId(doc.approvedBy),
    isApproved: doc.isApproved,
    dateOfRequest: doc.dateOfRequest,
    requestDayOfOvertime: doc.requestDayOfOvertime,
    startOvertime: doc.startOvertime,
    endOvertime: doc.endOvertime,
    description: doc.description ?? "",
  });

const toFeedback = (doc) =>
  new OvertimeRequestFeedback({ ...toBaseProps(doc), overtimeRequestId: String(doc.overtimeRequestId), notes: doc.notes });

export class MongoOvertimeRequestRepository extends MongoRepository {
  constructor() {
    super({ model: OvertimeRequestModel, toEntity: toRequest });
  }

  async findByEmployeeId(employeeId) {
    if (!isValid(employeeId)) return [];
    const docs = await OvertimeRequestModel.find({ employeeId }).lean();
    return docs.map(toRequest);
  }

  async findApproved(employeeId, day) {
    if (!isValid(employeeId)) return [];
    const docs = await OvertimeRequestModel.find({
      employeeId,
      requestDayOfOvertime: day,
      isApproved: OvertimeRequestStatus.APPROVED,
    }).lean();
    return docs.map(toRequest);
  }

  async transition(id, from, changes) {
    if (!isValid(id)) return null;
    // Matching on the current status makes the change atomic: only one caller can win.
    const doc = await OvertimeRequestModel.findOneAndUpdate({ _id: id, isApproved: from }, changes, {
      returnDocument: "after",
      runValidators: true,
    }).lean();
    return doc ? toRequest(doc) : null;
  }
}

export class MongoOvertimeRequestFeedbackRepository extends MongoRepository {
  constructor() {
    super({ model: OvertimeRequestFeedbackModel, toEntity: toFeedback });
  }

  async findByRequestId(overtimeRequestId) {
    if (!isValid(overtimeRequestId)) return [];
    const docs = await OvertimeRequestFeedbackModel.find({ overtimeRequestId }).sort({ createdAt: 1 }).lean();
    return docs.map(toFeedback);
  }
}
