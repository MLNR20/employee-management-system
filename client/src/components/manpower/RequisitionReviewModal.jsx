import { useState } from "react";
import Modal from "../Modal";
import { requisitionDetails } from "./manpowerView";

/** The approval form: what was asked for, the approver's notes, and approve or return for changes. */
export default function RequisitionReviewModal({ request, isSaving, onDecide, onClose }) {
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const decide = (decision) => {
    if (decision === "return" && !notes.trim()) return setError("Say what needs to change before returning it.");
    setError("");
    return onDecide({ id: request._id, decision, notes: notes.trim() });
  };

  return (
    <Modal title="Manpower requisition approval" onClose={onClose}>
      <form onSubmit={(event) => event.preventDefault()} noValidate className="leave-form">
        <dl className="portal-details">
          {requisitionDetails(request).map(([label, value]) => (
            <div className="portal-detail-row" key={label}>
              <dt>{label}</dt>
              <dd>{value || "None"}</dd>
            </div>
          ))}
        </dl>
        <label htmlFor="requisition-notes">Notes (required to return it)</label>
        <textarea
          id="requisition-notes"
          rows={3}
          maxLength={2000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
        {error && (
          <p role="alert" className="text-sm text-red-500">
            {error}
          </p>
        )}
        <div className="leave-actions">
          <button type="button" className="leave-submit" disabled={isSaving} onClick={() => decide("approve")}>
            Approve
          </button>
          <button type="button" className="leave-cancel" disabled={isSaving} onClick={() => decide("return")}>
            Return for changes
          </button>
          <button type="button" className="leave-cancel" onClick={onClose}>
            Close
          </button>
        </div>
      </form>
    </Modal>
  );
}
