import { Repository } from "./Repository.js";

/** @extends {Repository<import("../leave/LeaveApproval").LeaveApproval>} */
export class LeaveApprovalRepository extends Repository {
  /** @returns {Promise<import("../leave/LeaveApproval").LeaveApproval[]>} */
  async findByLeaveRequestId(leaveRequestId) {
    throw new Error("LeaveApprovalRepository.findByLeaveRequestId not implemented");
  }
}
