import { Entity } from "../Entity.js";

export const OvertimeRequestStatus = Object.freeze({ PENDING: "Pending", APPROVED: "Approved", DECLINED: "Declined" });

/**
 * An employee asking for time past their shift to count as overtime. It starts pending, and only their
 * manager approves or declines it, once. Overtime is paid for approved requests and nothing else.
 */
export class OvertimeRequest extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.employeeId who asks
   * @param {string | null} [props.shiftScheduleId] the shift assignment in force on that day
   * @param {string | null} [props.approvedBy] employee id of the manager who decided it
   * @param {"Pending" | "Approved" | "Declined"} [props.isApproved]
   * @param {string} props.dateOfRequest "YYYY-MM-DD"
   * @param {string} props.requestDayOfOvertime "YYYY-MM-DD", the working day the overtime belongs to
   * @param {Date} props.startOvertime
   * @param {Date} props.endOvertime
   * @param {string} [props.description]
   */
  constructor({
    employeeId,
    shiftScheduleId = null,
    approvedBy = null,
    isApproved = OvertimeRequestStatus.PENDING,
    dateOfRequest,
    requestDayOfOvertime,
    startOvertime,
    endOvertime,
    description = "",
    ...base
  } = {}) {
    super(base);
    this.employeeId = employeeId;
    this.shiftScheduleId = shiftScheduleId;
    this.approvedBy = approvedBy;
    this.isApproved = isApproved;
    this.dateOfRequest = dateOfRequest;
    this.requestDayOfOvertime = requestDayOfOvertime;
    this.startOvertime = startOvertime;
    this.endOvertime = endOvertime;
    this.description = description;
  }
}

/** A manager's note on an overtime request. */
export class OvertimeRequestFeedback extends Entity {
  constructor({ overtimeRequestId, notes, ...base } = {}) {
    super(base);
    this.overtimeRequestId = overtimeRequestId;
    this.notes = notes;
  }
}
