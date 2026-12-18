import { TicketChangePublisher } from "../../application/ports/TicketChangePublisher.js";
import { employeeRoom, permissionRoom } from "./SocketIoNotificationPublisher.js";

export const TICKET_CHANGED_EVENT = "ticket:changed";

/**
 * Pushes a ticket's new status to the administrators who can see tickets and to the employee who sent it.
 * Only the id and status go out: a client that shows the ticket reloads it through the API, which checks access.
 * Like the notification publisher, it is created before the HTTP server exists, so Socket.IO is attached later.
 */
export class SocketIoTicketPublisher extends TicketChangePublisher {
  #io = null;

  attach(io) {
    this.#io = io;
  }

  publish(ticket) {
    this.#io
      ?.to([permissionRoom("tickets:view"), employeeRoom(ticket.employeeId)])
      .emit(TICKET_CHANGED_EVENT, { _id: ticket.id, status: ticket.status });
  }
}
