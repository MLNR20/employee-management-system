import { ticketStatusLabel } from "../domain/ticket/Ticket";

/** A ticket's status as a coloured pill, the same in the employee portal and on HR's screen. */
export default function TicketStatusBadge({ status }) {
  return <span className={`leave-badge ticket-badge-${status}`}>{ticketStatusLabel(status)}</span>;
}
