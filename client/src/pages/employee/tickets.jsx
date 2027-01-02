import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import PortalLayout from "../../components/employee/PortalLayout";
import DataTable from "../../components/datatable/DataTable";
import TicketStatusBadge from "../../components/TicketStatusBadge";
import Modal from "../../components/Modal";
import PlusIcon from "../../components/PlusIcon";
import { TICKET_DESCRIPTION_MAX, ticketStatusLabel } from "../../domain/ticket/Ticket";
import { employeePortal } from "../../container";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { HttpEmployeePortalRepository } from "../../infrastructure/repositories/HttpEmployeePortalRepository";

const QUERY_KEY = ["employee-portal", "tickets"];

const portal = new HttpEmployeePortalRepository();
const ticketsPage = (params) => portal.getPage("tickets", params);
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

/** Tickets to HR: the ones the employee has sent with where each stands, and a pop-up to send another. */
export default function EmployeeTickets() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const [description, setDescription] = useState("");
  const [open, setOpen] = useState(false);

  const { table, tableProps } = useTablePage(QUERY_KEY, ticketsPage);

  const submitTicket = useMutation({
    mutationFn: employeePortal.submitTicket,
    onSuccess: () => {
      enqueueSnackbar("Ticket sent to HR.", { variant: "success" });
      setDescription("");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error) => enqueueSnackbar(messageOf(error), { variant: "error" }),
  });

  const submit = (event) => {
    event.preventDefault();
    if (!description.trim()) return enqueueSnackbar("Describe your concern first.", { variant: "error" });
    submitTicket.mutate({ description: description.trim() });
  };

  // Escape closes the pop-up but keeps the draft; Cancel throws it away.
  const close = () => !submitTicket.isPending && setOpen(false);
  const cancel = () => {
    setDescription("");
    setOpen(false);
  };

  return (
    <PortalLayout crumbs={[{ label: "HR Tickets" }]}>
      <div className="portal-column">
        <section className="portal-panel portal-panel-bare" aria-labelledby="ticket-list-heading">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 id="ticket-list-heading" className="portal-panel-title" style={{ margin: 0 }}>
              My tickets
            </h2>
            <button type="button" className="leave-submit inline-flex items-center gap-2" onClick={() => setOpen(true)}>
              <PlusIcon />
              Submit a ticket
            </button>
          </div>
          {/* Read-only: only HR changes a ticket once it is sent. */}
          <div className="attendance-table-wrap">
            <DataTable
              columns={serverColumns(columns)}
              {...tableProps}
              getRowId={(ticket) => ticket._id}
              emptyMessage={table.search ? "No tickets match your search." : "You have not sent any tickets yet."}
            />
          </div>
        </section>
      </div>

      {open && (
        <Modal title="Submit a ticket to HR" onClose={close}>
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
              <button type="button" className="leave-cancel" onClick={cancel} disabled={submitTicket.isPending}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </PortalLayout>
  );
}
