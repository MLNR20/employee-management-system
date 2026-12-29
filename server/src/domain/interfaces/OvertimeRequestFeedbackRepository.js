import { Repository } from "./Repository.js";

/** @extends {Repository<import("../overtime/OvertimeRequest").OvertimeRequestFeedback>} */
export class OvertimeRequestFeedbackRepository extends Repository {
  /** Oldest first. */
  async findByRequestId(overtimeRequestId) {
    throw new Error("OvertimeRequestFeedbackRepository.findByRequestId not implemented");
  }
}
