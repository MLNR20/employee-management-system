import { Repository } from "./Repository.js";

/** @extends {Repository<import("../payroll/PayrollPeriod").PayrollPeriod>} */
export class PayrollPeriodRepository extends Repository {
  /**
   * Stores the periods that are not there yet; a period is known by its first day. Safe to repeat.
   * @param {Array<{from: string, to: string}>} periods
   * @returns {Promise<number>} how many were added
   */
  async addMissing(periods) {
    throw new Error("PayrollPeriodRepository.addMissing not implemented");
  }
}
