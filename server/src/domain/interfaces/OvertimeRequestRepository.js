import { Repository } from "./Repository.js";

/** @extends {Repository<import("../overtime/OvertimeRequest").OvertimeRequest>} */
export class OvertimeRequestRepository extends Repository {
  async findByEmployeeId(employeeId) {
    throw new Error("OvertimeRequestRepository.findByEmployeeId not implemented");
  }

  /** The employee's approved requests for that "YYYY-MM-DD" working day. */
  async findApproved(employeeId, day) {
    throw new Error("OvertimeRequestRepository.findApproved not implemented");
  }

  /** Applies `changes` only while the request is in status `from`; null when it no longer is. */
  async transition(id, from, changes) {
    throw new Error("OvertimeRequestRepository.transition not implemented");
  }
}
