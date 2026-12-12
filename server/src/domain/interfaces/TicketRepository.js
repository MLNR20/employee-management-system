import { Repository } from "./Repository.js";

/**
 * Tickets that employees send to HR. `findAll` returns them newest first.
 *
 * @extends {Repository<import("../ticket/Ticket").Ticket>}
 */
export class TicketRepository extends Repository {
  /** The employee's own tickets, newest first. */
  async findByEmployeeId(employeeId) {
    throw new Error("TicketRepository.findByEmployeeId not implemented");
  }

  /** Deletes every ticket of an employee whose record is being deleted. */
  async removeForEmployee(employeeId) {
    throw new Error("TicketRepository.removeForEmployee not implemented");
  }
}
