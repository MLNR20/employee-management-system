import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import PortalLayout from "../../components/employee/PortalLayout";
import DataTable from "../../components/datatable/DataTable";
import TicketStatusBadge from "../../components/TicketStatusBadge";
import { TICKET_DESCRIPTION_MAX, ticketStatusLabel } from "../../domain/ticket/Ticket";
import { employeePortal } from "../../container";

const QUERY_KEY = ["employee-portal", "tickets"];

const messageOf = (error) => error?.response?.data?.message ?? "Something went wrong. Please try again.";

const columns = [
  {
    key: "dateCreated",
    header: "Submitted",
    accessor: (ticket) => new Date(ticket.dateCreated),
    render: (ticket) => new Date(ticket.dateCreated).toLocaleDateString(),
  },
  {
    key: "description",
    header: "Description",
    render: (ticket) => <p className="ticket-text">{ticket.description}</p>,
  },
  {
    key: "status",
    header: "Status",
    accessor: (ticket) => ticketStatusLabel(ticket.status),
    render: (ticket) => <TicketStatusBadge status={ticket.status} />,
  },
];

/** Tickets to HR: the form to send one, and the ones the employee has sent with where each stands. */
export default function EmployeeTickets() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const [description, setDescription] = useState("");

  const tickets = useQuery({ queryKey: QUERY_KEY, queryFn: employeePortal.getTickets });
  const sent = tickets.data ?? [];

  const submitTicket = useMutation({
    mutationFn: employeePortal.submitTicket,
    onSuccess: () => {
      enqueueSnackbar("Ticket sent to HR.", { variant: "success" });
      setDescription("");
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error) => enqueueSnackbar(messageOf(error), { variant: "error" }),
  });

  const submit = (event) => {
    event.preventDefault();
    if (!description.trim()) return enqueueSnackbar("Describe your concern first.", { variant: "error" });
    submitTicket.mutate({ description: description.trim() });
  };

  return (
    <PortalLayout>
      <div className="portal-column">
        <section className="portal-panel" aria-labelledby="ticket-submit-heading">
          <h2 id="ticket-submit-heading" className="portal-panel-title">
            Submit a ticket to HR
          </h2>
          <form onSubmit={submit} noValidate className="leave-form">
            <label htmlFor="ticket-description">Description</label>
            <textarea
              id="ticket-description"
              rows={5}
              maxLength={TICKET_DESCRIPTION_MAX}
              placeholder="Tell HR what you need help with."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
            <p className="leave-hint">
              {description.length} of {TICKET_DESCRIPTION_MAX} characters
            </p>
            <div className="leave-actions">
              <button type="submit" className="leave-submit" disabled={submitTicket.isPending}>
                {submitTicket.isPending ? "Sending…" : "Submit ticket"}
              </button>
            </div>
          </form>
        </section>

        <section className="portal-panel" aria-labelledby="ticket-list-heading">
          <h2 id="ticket-list-heading" className="portal-panel-title">
            My tickets
          </h2>
          {/* Read-only: only HR changes a ticket once it is sent. */}
          <div className="attendance-table-wrap">
            <DataTable
              columns={columns}
              data={sent}
              getRowId={(ticket) => ticket._id}
              isLoading={tickets.isLoading}
              isFetching={tickets.isFetching}
              error={tickets.error}
              emptyMessage={sent.length === 0 ? "You have not sent any tickets yet." : "No tickets match your search."}
            />
          </div>
        </section>
      </div>
    </PortalLayout>
  );
}
