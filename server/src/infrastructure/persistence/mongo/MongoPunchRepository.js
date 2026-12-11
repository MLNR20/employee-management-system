import mongoose from "mongoose";
import { MongoRepository } from "./MongoRepository.js";
import { Punch } from "../../../domain/attendance/Punch.js";
import { PunchModel } from "./models/punchModel.js";
import { toBaseProps } from "./models/baseSchema.js";

const toPunch = (doc) =>
  new Punch({
    ...toBaseProps(doc),
    attendanceId: String(doc.attendanceId),
    punchType: doc.punchType,
    punchTimestamp: doc.punchTimestamp,
    punchSource: doc.punchSource,
  });

export class MongoPunchRepository extends MongoRepository {
  constructor() {
    super({ model: PunchModel, toEntity: toPunch });
  }

  async findByAttendanceId(attendanceId) {
    if (!mongoose.isValidObjectId(attendanceId)) return [];
    const docs = await PunchModel.find({ attendanceId }).sort({ punchTimestamp: 1, createdAt: 1 }).lean();
    return docs.map(toPunch);
  }

  async removeForAttendance(attendanceId) {
    if (!mongoose.isValidObjectId(attendanceId)) return;
    await PunchModel.deleteMany({ attendanceId });
  }
}
