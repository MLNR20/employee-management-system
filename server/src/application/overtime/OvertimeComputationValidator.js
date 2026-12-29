import { OvertimeRequestStatus } from "../../domain/overtime/OvertimeRequest.js";
import { ValidationError } from "../../domain/errors.js";

const MS_PER_HOUR = 60 * 60 * 1000;

/** Whether an overtime request may be turned into hours and pay for an employee. */
export class OvertimeComputationValidator {
  /**
   * Throws ValidationError unless the request is this employee's, approved, has a positive duration, and
   * there is an hourly rate record of this same employee. There is no falling back to another rate.
   *
   * @param {Object} input
   * @param {string} input.employeeId
   * @param {import("../../domain/overtime/OvertimeRequest").OvertimeRequest} input.request
   * @param {import("../../domain/salary/SalaryRate").SalaryRate | null} input.rate the rate in force on the day
   * @returns {{hours: number, hourlyRate: number}}
   */
  validate({ employeeId, request, rate }) {
    if (!request || !employeeId || String(request.employeeId) !== String(employeeId)) {
      throw new ValidationError("That overtime request is not this employee's");
    }
    if (request.isApproved !== OvertimeRequestStatus.APPROVED) {
      throw new ValidationError(`Only approved overtime counts; this request is ${request.isApproved}`);
    }
    const hours = (new Date(request.endOvertime) - new Date(request.startOvertime)) / MS_PER_HOUR;
    if (!(hours > 0)) throw new ValidationError("startOvertime must be before endOvertime");
    if (!rate || String(rate.employeeId) !== String(employeeId) || !(rate.hourlyRate > 0)) {
      throw new ValidationError(
        `This employee has no hourly rate on file for ${request.requestDayOfOvertime}. Assign one before approving overtime.`
      );
    }
    return { hours: Math.round(hours * 100) / 100, hourlyRate: rate.hourlyRate };
  }
}
