import { useEffect, useId } from "react";
import DetailHistory from "./DetailHistory";

/**
 * The one details view of a record: a side panel with its title, heading and status, its fields, its history
 * and, as children, its actions. Mounted while open; Escape or the backdrop closes it.
 *
 * rows: [[label, value]], where an empty value leaves the row out.
 * history?: [{ _id, status, dateCreated, notes }], oldest first.
 */
export default function DetailDrawer({ title, heading, status, rows, history, onClose, children }) {
  const headingId = useId();

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div className="leave-drawer-backdrop" onMouseDown={onClose} />
      <aside className="leave-drawer" role="dialog" aria-modal="true" aria-labelledby={headingId}>
        <div className="leave-drawer-head">
          <h2 id={headingId} className="portal-panel-title">
            {title}
          </h2>
          <button type="button" className="leave-drawer-close" aria-label="Close details" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="leave-drawer-body">
          <p className="leave-drawer-type">{heading}</p>
          <span className={`leave-badge leave-badge-${status.toLowerCase()}`}>{status}</span>
          <dl className="portal-details leave-drawer-details">
            {rows
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div className="portal-detail-row" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          {history && <DetailHistory history={history} />}
          {children}
        </div>
      </aside>
    </>
  );
}
