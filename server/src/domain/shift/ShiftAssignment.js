import { Entity } from "../Entity.js";

/**
 * An employee's shift from a given day. Assignments are a history, like salary rates: moving someone
 * to another shift is a new assignment with a later `effectiveFrom`, and the shift on any day is the
 * latest assignment that started on or before it.
 *
 * `hoursWorked`, `overtimeHours` and `days` are worked out from attendance when they are asked for (see
 * attendance/hourComputationService.js). They are never stored, and are null until then.
 */
export class ShiftAssignment extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.employeeId
   * @param {string} props.shiftId
   * @param {string} props.effectiveFrom "YYYY-MM-DD", the first day the shift applies
   * @param {string} props.assignedBy id of the administrator who made the assignment
   * @param {number | null} [props.hoursWorked] total hours worked while this assignment applied
   * @param {number | null} [props.overtimeHours] total hours worked beyond the shift's scheduled ones
   * @param {Array<{date: string, hoursWorked: number, overtimeHours: number, isHoliday: boolean}> | null} [props.days]
   *   the same, day by day
   */
  constructor({
    employeeId,
    shiftId,
    effectiveFrom,
    assignedBy,
    hoursWorked = null,
    overtimeHours = null,
    days = null,
    ...base
  } = {}) {
    super(base);
    this.employeeId = employeeId;
    this.shiftId = shiftId;
    this.effectiveFrom = effectiveFrom;
    this.assignedBy = assignedBy;
    this.hoursWorked = hoursWorked;
    this.overtimeHours = overtimeHours;
    this.days = days;
  }
}
