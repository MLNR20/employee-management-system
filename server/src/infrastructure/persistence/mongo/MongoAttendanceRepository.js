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
    leaveRequestId: doc.leaveRequestId ? String(doc.leaveRequestId) : null,
    autoStoppedAt: doc.autoStoppedAt ?? null,
    payableUntil: doc.payableUntil ?? null,
    actualTimeOut: doc.actualTimeOut ?? null,
    overtimeRequestIds: doc.overtimeRequestIds ?? [],
    overtimeRate: doc.overtimeRate ?? null,
    shiftId: doc.shiftId ? String(doc.shiftId) : null,
    lateMinutes: doc.lateMinutes ?? 0,
    isHoliday: doc.isHoliday ?? false,
    overtimeHours: doc.overtimeHours ?? 0,
    nightHours: doc.nightHours ?? 0,
    nightDifferential: Boolean(doc.nightDifferential),
    lunchTime: doc.lunchTime ?? 0,
    overbreak: doc.overbreak ?? 0,
  });

/** The stored records of a date range and a set of employees; either may be left out. */
const matching = ({ from, to, employeeIds }) => ({
  // `date` is "YYYY-MM-DD" text, which sorts and compares like a date.
  ...((from || to) && { date: { ...(from && { $gte: from }), ...(to && { $lte: to }) } }),
  ...(employeeIds && { employeeId: { $in: employeeIds.filter((id) => mongoose.isValidObjectId(id)) } }),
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

  /**
   * `from` and `to` ("YYYY-MM-DD", both included) limit the page to those days, and `employeeIds` to those
   * employees' records (none at all if it is empty).
   */
  async findPage({ from, to, employeeIds, ...request }) {
    return super.findPage(request, matching({ from, to, employeeIds }));
  }

  /** Every record in the range for those employees, whose day contains `search`; newest day first. */
  async findMatching({ from, to, employeeIds, search }) {
    const scope = matching({ from, to, employeeIds });
    // The search is only ever a date (digits and dashes), so it is safe inside a pattern.
    const filter = search ? { $and: [scope, { date: { $regex: search.replace(/[^0-9-]/g, "") } }] } : scope;
    const docs = await AttendanceModel.find(filter).sort({ date: -1, timeIn: -1 }).lean();
    return docs.map(toAttendance);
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

  async findAllOpen() {
    const docs = await AttendanceModel.find({ timeOut: null }).lean();
    return docs.map(toAttendance);
  }

  /** Writes `changes` only if the record is still open, so a time out made meanwhile is never overwritten. */
  async closeIfOpen(id, changes) {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await AttendanceModel.findOneAndUpdate({ _id: id, timeOut: null }, changes, {
      returnDocument: "after",
      runValidators: true,
    }).lean();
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
