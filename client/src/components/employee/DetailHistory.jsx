import { statusBadge } from "../overtime/overtimeView";

/** The History part of a details panel: each step with its status, when it happened and what was done. */
export default function DetailHistory({ history = [] }) {
  return (
    <section aria-label="History">
      <h3 className="detail-history-title">History</h3>
      <ol className="detail-history">
        {history.map((entry) => (
          <li key={entry._id}>
            <div className="detail-history-head">
              {statusBadge(entry.status)}
              {entry.dateCreated && <time dateTime={entry.dateCreated}>{new Date(entry.dateCreated).toLocaleString()}</time>}
            </div>
            <p>{entry.notes}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1);

/** A leave request's history: filed, then approved or rejected, or cancelled. `filedBy` names whose it is. */
export function leaveHistory(leave, filedBy) {
  const filed = leave.dateCreated || leave.createdAt;
  const history = [{ _id: "filed", status: "pending", dateCreated: filed, notes: filedBy ? `Filed by ${filedBy}` : "Filed" }];
  const { decision } = leave;

  if (decision) {
    const by = decision.decidedBy ? ` by ${decision.decidedBy}` : "";
    const note = decision.remarks ? `\nNote: ${decision.remarks}` : "";
    history.push({
      _id: "decided",
      status: decision.decision,
      dateCreated: decision.decidedAt,
      notes: `${capitalise(decision.decision)}${by}${note}`,
    });
  } else if (leave.status !== "pending") {
    history.push({ _id: leave.status, status: leave.status, dateCreated: leave.dateUpdated, notes: capitalise(leave.status) });
  }
  return history;
}
