import { useState } from "react";
import Modal from "../Modal";

/**
 * A manager's decision on one overtime request, with an optional note. `overtimeRequestId` comes from the
 * row that was picked and goes back with the note: onDecide({ overtimeRequestId, notes, decision }).
 */
export default function OvertimeFeedbackModal({ overtimeRequestId, summary, isSaving, onDecide, onClose }) {
  const [notes, setNotes] = useState("");
  const decide = (decision) => onDecide({ overtimeRequestId, notes: notes.trim(), decision });

  return (
    <Modal title="Review overtime" onClose={onClose}>
      <form className="leave-form" onSubmit={(event) => event.preventDefault()}>
        <p>{summary}</p>
        <input type="hidden" name="overtime_request_id" value={overtimeRequestId} readOnly />
        <label htmlFor="overtime-notes">Notes (optional)</label>
        <textarea id="overtime-notes" name="notes" rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <div className="leave-actions">
          <button type="button" className="leave-submit" disabled={isSaving} onClick={() => decide("approve")}>
            Approve
          </button>
          <button type="button" className="leave-cancel" disabled={isSaving} onClick={() => decide("decline")}>
            Decline
          </button>
          <button type="button" className="leave-cancel" onClick={onClose}>
            Close
          </button>
        </div>
      </form>
    </Modal>
  );
}
