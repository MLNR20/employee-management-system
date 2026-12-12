import { Repository } from "./Repository.js";

/** @extends {Repository<import("../attendance/Punch").Punch>} */
export class PunchRepository extends Repository {
  /** @returns {Promise<import("../attendance/Punch").Punch[]>} every punch of a record, earliest first */
  async findByAttendanceId(attendanceId) {
    throw new Error("PunchRepository.findByAttendanceId not implemented");
  }

  /** Deletes a record's punches for good, for when the record itself is deleted. */
  async removeForAttendance(attendanceId) {
    throw new Error("PunchRepository.removeForAttendance not implemented");
  }
}
