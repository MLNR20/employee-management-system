import { Entity, baseProps } from "../Entity";

export const TicketStatus = Object.freeze({
  OPEN: "open",
  IN_PROGRESS: "in_progress",
  RESOLVED: "resolved",
  CLOSED: "closed",
});

const STATUS_LABELS = {
  [TicketStatus.OPEN]: "Open",
  [TicketStatus.IN_PROGRESS]: "In progress",
  [TicketStatus.RESOLVED]: "Resolved",
  [TicketStatus.CLOSED]: "Closed",
};

export const ticketStatusLabel = (status) => STATUS_LABELS[status] ?? status;

/** The longest description the server accepts. */
export const TICKET_DESCRIPTION_MAX = 2000;

/** A ticket an employee sent to HR, as HR sees it: with the sender's name. */
export class Ticket extends Entity {
  constructor({ employeeId, employeeName, description, status, ...base } = {}) {
    super(base);
    this.employeeId = employeeId;
    this.employeeName = employeeName;
    this.description = description;
    this.status = status;
  }

  static fromApi(raw = {}) {
    return new Ticket({
      ...baseProps(raw),
      employeeId: raw.employeeId,
      employeeName: raw.employeeName,
      description: raw.description,
      status: raw.status,
    });
  }
}
