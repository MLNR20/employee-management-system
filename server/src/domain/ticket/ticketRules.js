import { ValidationError } from "../errors.js";
import { TicketStatus } from "./Ticket.js";

const STATUSES = Object.values(TicketStatus);

export const TICKET_DESCRIPTION_MAX = 2000;

/** Throws ValidationError unless there is a description of a sensible length. */
export function assertValidTicket({ description }) {
  if (typeof description !== "string" || description.trim() === "") {
    throw new ValidationError("Send all required fields: description");
  }
  if (description.trim().length > TICKET_DESCRIPTION_MAX) {
    throw new ValidationError(`description cannot be longer than ${TICKET_DESCRIPTION_MAX} characters`);
  }
}

/** Throws ValidationError unless the status is one of TicketStatus. */
export function assertValidTicketStatus(status) {
  if (!STATUSES.includes(status)) {
    throw new ValidationError(`status must be one of: ${STATUSES.join(", ")}`);
  }
}
