import { NotFoundError } from "../../domain/errors.js";
import { TicketStatus } from "../../domain/ticket/Ticket.js";
import { assertValidTicket, assertValidTicketStatus } from "../../domain/ticket/ticketRules.js";

/**
 * Employees sending tickets to HR, and HR reviewing them. The employee is always passed in by the
 * caller (the signed-in employee), never read from the request body.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/TicketRepository").TicketRepository} deps.ticketRepository
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 */
export const createTicketUseCases = ({ ticketRepository, employeeRepository }) => {
  /** Adds who sent each ticket, so reviewing them does not need access to the employee records. */
  const withEmployeeNames = async (tickets) => {
    const employees = await employeeRepository.findAll();
    const names = new Map(employees.map((e) => [e.id, `${e.first_name} ${e.last_name}`]));
    return tickets.map((ticket) => ({ ...ticket, employeeName: names.get(ticket.employeeId) ?? "(removed)" }));
  };

  return {
    /** Every ticket, newest first, with the sender's name. */
    async listTickets() {
      return withEmployeeNames(await ticketRepository.findAll());
    },

    /** Sends a ticket to HR for the employee. It always starts "open". */
    async submit(employeeId, input = {}) {
      assertValidTicket(input);

      const employee = await employeeRepository.findById(employeeId);
      if (!employee || employee.isActive === false) throw new NotFoundError("Employee not found");

      return ticketRepository.create({
        employeeId, // the signed-in employee, whatever the body said
        description: input.description.trim(),
        status: TicketStatus.OPEN,
      });
    },

    /** The employee's own tickets, newest first. */
    async listForEmployee(employeeId) {
      return ticketRepository.findByEmployeeId(employeeId);
    },

    /** HR moves a ticket to a new status, e.g. "in_progress" or "resolved". */
    async updateStatus(id, status) {
      assertValidTicketStatus(status);
      const ticket = await ticketRepository.update(id, { status });
      if (!ticket) throw new NotFoundError("Ticket not found");
      const [named] = await withEmployeeNames([ticket]);
      return named;
    },
  };
};
