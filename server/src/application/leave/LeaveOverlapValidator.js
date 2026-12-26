import { LeaveStatus } from "../../domain/leave/LeaveRequest.js";
import { ValidationError } from "../../domain/errors.js";

/** A request in one of these states holds its days. */
const HOLDING = [LeaveStatus.PENDING, LeaveStatus.APPROVED];

const day = (value) => new Date(value).toISOString().slice(0, 10);

/** One employee cannot have two pending or approved leave requests covering the same day. */
export class LeaveOverlapValidator {
  /** @param {import("../../domain/interfaces/LeaveRequestRepository").LeaveRequestRepository} leaveRequestRepository */
  constructor(leaveRequestRepository) {
    this.leaveRequestRepository = leaveRequestRepository;
  }

  /**
   * Throws ValidationError when the days clash with another request of this employee.
   *
   * @param {Object} leave
   * @param {string} leave.employeeId
   * @param {Date} leave.dateFrom
   * @param {Date} leave.dateTo included
   * @param {string} leave.status what the request is or is about to be; only a pending or approved one can clash
   * @param {string} [leave.excludeId] the request being decided, so that it does not clash with itself
   */
  async validate({ employeeId, dateFrom, dateTo, status, excludeId }) {
    if (!(new Date(dateFrom) <= new Date(dateTo))) {
      throw new ValidationError("endDate cannot be before startDate");
    }
    if (!HOLDING.includes(status)) return;

    const clash = (await this.leaveRequestRepository.findOverlapping(employeeId, dateFrom, dateTo, HOLDING)).find(
      (other) => other.id !== excludeId
    );
    if (!clash) return;

    const dates = day(clash.startDate) === day(clash.endDate) ? day(clash.startDate) : `${day(clash.startDate)} to ${day(clash.endDate)}`;
    throw new ValidationError(
      `These dates overlap ${clash.status === LeaveStatus.APPROVED ? "an approved" : "a pending"} leave request (${dates})`
    );
  }
}
