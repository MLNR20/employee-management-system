import { useState } from "react";
import { Link } from "react-router-dom";
import { useEmployees, useLeaveTypes } from "../../hooks/useEntities";
import useLeaveDecision from "../../hooks/useLeaveDecision";
import { LeaveStatus, dateOnly } from "../../domain/leave/Leave";
import { formatRange, leaveTiming } from "../../domain/dashboard/overview";
import { nameOf } from "../../resources/shared";
import { ListSkeleton } from "../Skeleton";

const SHOWN = 6;

const orders = [
  { value: "oldest", label: "Oldest leave date first" },
  { value: "newest", label: "Newest leave date first" },
];

/**
 * Leave requests still waiting for a decision, by leave date: the oldest first unless the newest is asked
 * for. They can be approved or rejected here by whoever may do that.
 *
 * requests: LeaveRequest[]   every leave request; this component picks the pending ones
 */
export default function PendingDecisions({ requests, today, loading, error, can }) {
  const { data: employees = [], isLoading: loadingEmployees } = useEmployees();
  const { data: leaveTypes = [], isLoading: loadingTypes } = useLeaveTypes();
  const decide = useLeaveDecision();
  const [order, setOrder] = useState("oldest");
  const direction = order === "oldest" ? 1 : -1;

  const pending = requests
    .filter((request) => request.status === LeaveStatus.PENDING)
    .sort((a, b) => direction * dateOnly(a.startDate).localeCompare(dateOnly(b.startDate)));
  const actions = [
    { key: "approve", label: "Approve", title: "Approve this leave?", className: "dash-button-dark" },
    { key: "reject", label: "Reject", title: "Reject this leave?", className: "dash-button-light" },
  ].filter((action) => can(`leave-requests:${action.key}`));

  let body;
  // Wait for the names too, so nobody shows as "(removed)" while they load.
  if (loading || (pending.length > 0 && (loadingEmployees || loadingTypes))) {
    body = <ListSkeleton rows={4} label="Loading the pending requests" />;
  } else if (error) {
    body = <p className="dash-error">Something went wrong loading the leave requests.</p>;
  } else if (pending.length === 0) {
    body = <p className="dash-empty">Nothing is waiting for a decision.</p>;
  } else {
    body = (
      <>
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th scope="col">Employee</th>
                <th scope="col">Leave dates</th>
                <th scope="col">Status</th>
                {actions.length > 0 && <th scope="col">Action</th>}
              </tr>
            </thead>
            <tbody>
              {pending.slice(0, SHOWN).map((request) => {
                const from = dateOnly(request.startDate);
                const range = formatRange(from, dateOnly(request.endDate));
                const timing = leaveTiming(from, today);
                const name = nameOf(employees, request.employeeId, (e) => e.fullName);
                return (
                  <tr key={request.id}>
                    <td>
                      <p className="dash-strong">{name}</p>
                      <p className="dash-muted">{nameOf(leaveTypes, request.leaveTypeId, (t) => t.name)}</p>
                    </td>
                    <td>
                      <p>{range}</p>
                      <p className="dash-muted">
                        {request.days} {request.days === 1 ? "day" : "days"}
                      </p>
                    </td>
                    <td>
                      <span className={`dash-pill dash-pill-${timing.tone}`}>{timing.label}</span>
                    </td>
                    {actions.length > 0 && (
                      <td>
                        <div className="dash-row-actions">
                          {actions.map((action) => (
                            <button
                              key={action.key}
                              type="button"
                              className={`dash-button ${action.className}`}
                              aria-label={`${action.label} leave of ${name}, ${range}`}
                              onClick={() => decide(request.id, action.key, action.title, true)}
                            >
                              {action.label}
                            </button>
                          ))}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Link to="/leave-requests" className="dash-link">
          {pending.length > SHOWN ? `Review all ${pending.length} requests` : "Review leave requests"}{" "}
          <span aria-hidden="true">→</span>
        </Link>
      </>
    );
  }

  return (
    <section className="dash-card dash-decisions">
      <div className="dash-card-head">
        <h2 className="dash-title">
          Needs your decision {!loading && !error && <span className="dash-count">({pending.length})</span>}
        </h2>
        <select
          className="dash-select"
          aria-label="Order of the pending requests"
          value={order}
          onChange={(event) => setOrder(event.target.value)}
        >
          {orders.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      {body}
    </section>
  );
}
