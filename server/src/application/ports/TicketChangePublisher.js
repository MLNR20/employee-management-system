/**
 * Tells connected clients that a ticket's status changed, so lists showing it can refresh at once.
 * The use cases only know this contract; Socket.IO is one implementation (see infrastructure/realtime).
 */
export class TicketChangePublisher {
  /** @param {import("../../domain/ticket/Ticket").Ticket} ticket the ticket, as it is now */
  publish(ticket) {
    throw new Error("TicketChangePublisher.publish not implemented");
  }
}
