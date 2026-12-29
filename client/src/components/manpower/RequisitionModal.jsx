import { useState } from "react";
import Modal from "../Modal";

/** Submits a new manpower requisition, or edits one that HR has not decided or that was returned. */
export default function RequisitionModal({ request, isSaving, onSubmit, onClose }) {
  const [form, setForm] = useState({ jobTitle: request?.jobTitle ?? "", description: request?.description ?? "" });
  const [error, setError] = useState("");
  const change = (name) => (event) => setForm((f) => ({ ...f, [name]: event.target.value }));
  const returned = request?.status === "Returned";

  const submit = (event) => {
    event.preventDefault();
    const jobTitle = form.jobTitle.trim();
    const description = form.description.trim();
    if (!jobTitle || !description) return setError("Enter the job title and the description.");
    setError("");
    return onSubmit({ jobTitle, description });
  };

  return (
    <Modal title={request ? "Edit manpower requisition" : "Manpower requisition form"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="leave-form">
        <label htmlFor="requisition-title">Job title</label>
        <input id="requisition-title" maxLength={150} value={form.jobTitle} onChange={change("jobTitle")} />
        <label htmlFor="requisition-description">Description</label>
        <textarea
          id="requisition-description"
          rows={5}
          maxLength={2000}
          value={form.description}
          onChange={change("description")}
        />
        <p className="leave-hint">HR approves it first, then upper management.</p>
        {error && (
          <p role="alert" className="text-sm text-red-500">
            {error}
          </p>
        )}
        <div className="leave-actions">
          <button type="submit" className="leave-submit" disabled={isSaving}>
            {isSaving ? "Saving…" : returned ? "Resubmit" : request ? "Save changes" : "Submit"}
          </button>
          <button type="button" className="leave-cancel" onClick={onClose}>
            Close
          </button>
        </div>
      </form>
    </Modal>
  );
}
