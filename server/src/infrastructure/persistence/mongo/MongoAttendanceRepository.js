import mongoose from "mongoose";
import { MongoRepository } from "./MongoRepository.js";
import { Attendance } from "../../../domain/attendance/Attendance.js";
import { InvalidStateError } from "../../../domain/errors.js";
import { AttendanceModel } from "./models/attendanceModel.js";
import { toBaseProps } from "./models/baseSchema.js";

const toAttendance = (doc) =>
  new Attendance({
    ...toBaseProps(doc),
    employeeId: String(doc.employeeId),
    date: doc.date,
    timeIn: doc.timeIn,
    lunchOut: doc.lunchOut ?? null,
    lunchIn: doc.lunchIn ?? null,
    timeOut: doc.timeOut ?? null,
    hourlyRate: doc.hourlyRate,
    hoursWorked: doc.hoursWorked ?? null,
    shiftId: doc.shiftId ? String(doc.shiftId) : null,
    lateMinutes: doc.lateMinutes ?? 0,
    isHoliday: doc.isHoliday ?? false,
    overtimeHours: doc.overtimeHours ?? 0,
    nightHours: doc.nightHours ?? 0,
    nightDifferential: Boolean(doc.nightDifferential),
    lunchTime: doc.lunchTime ?? 0,
    overbreak: doc.overbreak ?? 0,
  });

export class MongoAttendanceRepository extends MongoRepository {
  constructor() {
    super({
      model: AttendanceModel,
      toEntity: toAttendance,
      searchFields: ["date"],
      duplicateError: () => new InvalidStateError("This employee already has an attendance record for that day"),
    });
  }

  /** `employeeIds`, when given, limits the page to those employees' records (none at all if it is empty). */
  async findPage({ employeeIds, ...request }) {
    const scope = employeeIds ? { employeeId: { $in: employeeIds.filter((id) => mongoose.isValidObjectId(id)) } } : {};
    return super.findPage(request, scope);
  }

  async setHoliday(date, isHoliday) {
    await AttendanceModel.updateMany({ date }, { isHoliday });
  }

  async findByEmployeeAndDate(employeeId, date) {
    if (!mongoose.isValidObjectId(employeeId)) return null;
    const doc = await AttendanceModel.findOne({ employeeId, date }).lean();
    return doc ? toAttendance(doc) : null;
  }

  async findByEmployeeId(employeeId, limit = 14) {
    if (!mongoose.isValidObjectId(employeeId)) return [];
    const docs = await AttendanceModel.find({ employeeId }).sort({ timeIn: -1 }).limit(limit).lean();
    return docs.map(toAttendance);
  }

  async findOpenByEmployeeId(employeeId) {
    if (!mongoose.isValidObjectId(employeeId)) return null;
    const doc = await AttendanceModel.findOne({ employeeId, timeOut: null }).sort({ timeIn: -1 }).lean();
    return doc ? toAttendance(doc) : null;
  }

  async findBetween(from, to, employeeId) {
    if (employeeId !== undefined && !mongoose.isValidObjectId(employeeId)) return [];
    // `date` is "YYYY-MM-DD" text, which sorts and compares like a date.
    const filter = { date: { $gte: from, $lte: to }, ...(employeeId && { employeeId }) };
    const docs = await AttendanceModel.find(filter).sort({ date: 1 }).lean();
    return docs.map(toAttendance);
  }
}
