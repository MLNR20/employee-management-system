import { useCallback, useEffect, useState } from "react";
import { useSnackbar } from "notistack";
import PageLayout from "../../components/PageLayout";
import DataTable from "../../components/datatable/DataTable";
import TicketStatusBadge from "../../components/TicketStatusBadge";
import { useAccess, useUpdateTicketStatus } from "../../hooks/useEntities";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { ticketsPage } from "../../infrastructure/repositories/tablePages";
import { TicketStatus, ticketStatusLabel } from "../../domain/ticket/Ticket";

const messageOf = (error) => error?.response?.data?.message ?? "Something went wrong. Please try again.";

const dateText = (date) => (date ? date.toLocaleDateString() : "");
const dateTimeText = (date) => (date ? date.toLocaleString() : "");

/** One ticket in full, with the status to move it to. Without the edit permission it is only read. */
function ReviewTicket({ ticket, canEdit, onClose }) {
  const { enqueueSnackbar } = useSnackbar();
  const update = useUpdateTicketStatus();
  const [status, setStatus] = useState(ticket.status);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = (event) => {
    event.preventDefault();
    update.mutate(
      { id: ticket.id, status },
      {
        onSuccess: () => {
          enqueueSnackbar("Ticket status updated.", { variant: "success" });
          onClose();
        },
        onError: (error) => enqueueSnackbar(messageOf(error), { variant: "error" }),
      }
    );
  };

  return (
    <div className="leave-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="leave-modal" role="dialog" aria-modal="true" aria-labelledby="ticket-review-heading">
        <h2 id="ticket-review-heading" className="portal-panel-title">
          Review ticket
        </h2>
        <dl className="portal-details leave-drawer-details">
          <div className="portal-detail-row">
            <dt>Employee</dt>
            <dd>{ticket.employeeName}</dd>
          </div>
          <div className="portal-detail-row">
            <dt>Submitted</dt>
            <dd>{dateTimeText(ticket.dateCreated)}</dd>
          </div>
          <div className="portal-detail-row">
            <dt>Last updated</dt>
            <dd>{dateTimeText(ticket.dateUpdated)}</dd>
          </div>
          <div className="portal-detail-row">
            <dt>Current status</dt>
            <dd>
              <TicketStatusBadge status={ticket.status} />
            </dd>
          </div>
        </dl>
        <div className="ticket-review-text">
          <p className="ticket-text">{ticket.description}</p>
        </div>
        <form onSubmit={save} className="leave-form">
          {canEdit && (
            <>
              <label htmlFor="ticket-status">New status</label>
              <select id="ticket-status" value={status} onChange={(event) => setStatus(event.target.value)} autoFocus>
                {Object.values(TicketStatus).map((value) => (
                  <option key={value} value={value}>
                    {ticketStatusLabel(value)}
                  </option>
                ))}
              </select>
            </>
          )}
          <div className="leave-actions">
            {canEdit && (
              <button type="submit" className="leave-submit" disabled={update.isPending || status === ticket.status}>
                {update.isPending ? "Saving…" : "Update status"}
              </button>
            )}
            <button type="button" className="leave-cancel" onClick={onClose}>
              Close
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** HR's queue of the tickets employees have sent: search and sort them, and review one to move it along. */
export default function HrTickets() {
  const { table, tableProps } = useTablePage(["tickets"], ticketsPage);
  const { can } = useAccess();
  const [reviewing, setReviewing] = useState(null);
  // Stable, so the dialog's key listener is not replaced on every render.
  const close = useCallback(() => setReviewing(null), []);

  const columns = [
    { key: "employeeName", header: "Employee" },
    {
      key: "description",
      header: "Description",
      render: (ticket) => <span className="ticket-excerpt">{ticket.description}</span>,
    },
    {
      key: "status",
      header: "Status",
      accessor: (ticket) => ticketStatusLabel(ticket.status),
      render: (ticket) => <TicketStatusBadge status={ticket.status} />,
    },
    { key: "dateCreated", header: "Submitted", render: (ticket) => dateText(ticket.dateCreated) },
    {
      key: "operations",
      header: "Operations",
      render: (ticket) => (
        <button
          type="button"
          className="focus:outline-none text-white bg-blue-700 hover:bg-blue-800 font-medium rounded-lg text-sm px-5 py-2.5"
          onClick={() => setReviewing(ticket)}
        >
          Review
        </button>
      ),
    },
  ];

  return (
    <PageLayout
      bare title="HR Tickets">
      <DataTable
        columns={serverColumns(columns)}
        {...tableProps}
        emptyMessage={table.search ? "No tickets match your search." : "No tickets have been submitted."}
      />
      {reviewing && <ReviewTicket ticket={reviewing} canEdit={can("tickets:edit")} onClose={close} />}
    </PageLayout>
  );
}
