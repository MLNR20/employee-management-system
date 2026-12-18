import { NotFoundError } from "../../domain/errors.js";
import { TicketStatus } from "../../domain/ticket/Ticket.js";
import { assertValidTicket, assertValidTicketStatus } from "../../domain/ticket/ticketRules.js";

/** How much of a ticket's description its notification shows. */
export const EXCERPT_MAX = 200;

/**
 * Employees sending tickets to HR, and HR reviewing them. The employee is always passed in by the
 * caller (the signed-in employee), never read from the request body.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/TicketRepository").TicketRepository} deps.ticketRepository
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {{createNotification: Function}} [deps.notificationUseCases] optional: when set, sending a ticket notifies
 *   the administrators who can see tickets
 * @param {import("../ports/TicketChangePublisher").TicketChangePublisher} [deps.ticketPublisher] optional: told when a
 *   ticket's status changes so open ticket lists refresh
 */
export const createTicketUseCases = ({ ticketRepository, employeeRepository, notificationUseCases, ticketPublisher }) => {
  /** Tells HR and administrators about a new ticket. The ticket is already saved, so a failure is only logged. */
  const notifyHr = async (ticket, employee) => {
    if (!notificationUseCases) return;
    try {
      const name = `${employee.first_name} ${employee.last_name}`.trim();
      const { description } = ticket;
      await notificationUseCases.createNotification({
        requiredPermission: "tickets:view",
        title: "New HR ticket",
        subtitle: name,
        body: description.length > EXCERPT_MAX ? `${description.slice(0, EXCERPT_MAX).trimEnd()}…` : description,
      });
    } catch (error) {
      console.error("Could not notify HR of a ticket", error);
    }
  };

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

      const ticket = await ticketRepository.create({
        employeeId, // the signed-in employee, whatever the body said
        description: input.description.trim(),
        status: TicketStatus.OPEN,
      });
      await notifyHr(ticket, employee);
      return ticket;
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
      // The change is already saved; a failed push must not turn that into an error for HR.
      try {
        ticketPublisher?.publish(ticket);
      } catch (error) {
        console.error("Could not publish a ticket change", error);
      }
      const [named] = await withEmployeeNames([ticket]);
      return named;
    },
  };
};
