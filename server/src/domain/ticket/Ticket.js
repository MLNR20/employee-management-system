import { Entity } from "../Entity.js";

/** Where a ticket stands. It starts "open". */
export const TicketStatus = Object.freeze({
  OPEN: "open",
  IN_PROGRESS: "in_progress",
  RESOLVED: "resolved",
  CLOSED: "closed",
});

/** A request or problem raised by an employee. */
export class Ticket extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.employeeId the employee the ticket belongs to
   * @param {string} props.description what the ticket is about
   * @param {string} [props.status] one of TicketStatus (default "open")
   */
  constructor({ employeeId, description, status = TicketStatus.OPEN, ...base } = {}) {
    super(base);
    this.employeeId = employeeId;
    this.description = description;
    this.status = status;
  }
}
