import { Repository } from "./Repository.js";

/** @extends {Repository<import("../attendance/Attendance").Attendance>} */
export class AttendanceRepository extends Repository {
  /** @returns {Promise<import("../attendance/Attendance").Attendance[]>} every record with no time out */
  async findAllOpen() {
    throw new Error("AttendanceRepository.findAllOpen not implemented");
  }

  /** Applies `changes` to the record only while it has no time out; null when it already has one. */
  async closeIfOpen(id, changes) {
    throw new Error("AttendanceRepository.closeIfOpen not implemented");
  }

  /** @returns {Promise<import("../attendance/Attendance").Attendance | null>} the employee's record for that "YYYY-MM-DD" day */
  async findByEmployeeAndDate(employeeId, date) {
    throw new Error("AttendanceRepository.findByEmployeeAndDate not implemented");
  }

  /**
   * The employee's records, newest day first.
   * @param {string} employeeId
   * @param {number} limit the most records to return
   * @returns {Promise<import("../attendance/Attendance").Attendance[]>}
   */
  async findByEmployeeId(employeeId, limit) {
    throw new Error("AttendanceRepository.findByEmployeeId not implemented");
  }

  /**
   * The employee's record that has no time out yet (the latest one, if several).
   * @returns {Promise<import("../attendance/Attendance").Attendance | null>}
   */
  async findOpenByEmployeeId(employeeId) {
    throw new Error("AttendanceRepository.findOpenByEmployeeId not implemented");
  }

  /**
   * Every employee's records for the days from `from` to `to` ("YYYY-MM-DD", both included).
   * @returns {Promise<import("../attendance/Attendance").Attendance[]>}
   */
  async findBetween(from, to) {
    throw new Error("AttendanceRepository.findBetween not implemented");
  }

  /**
   * Every record matching all that is given: days from `from` to `to`, employees in `employeeIds`
   * (none if it is empty), and a day containing `search`. Newest day first.
   * @param {{from?: string, to?: string, employeeIds?: string[], search?: string}} criteria
   * @returns {Promise<import("../attendance/Attendance").Attendance[]>}
   */
  async findMatching(criteria) {
    throw new Error("AttendanceRepository.findMatching not implemented");
  }
}
