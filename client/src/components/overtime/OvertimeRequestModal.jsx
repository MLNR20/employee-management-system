import { useState } from "react";
import Modal from "../Modal";
import { fromLocalInput, toLocalInput } from "../../domain/attendance/Attendance";

/**
 * Files a new overtime request, or changes a pending one. `onSubmit` gets the fields the server takes; the
 * approver and status are the server's to set.
 */
export default function OvertimeRequestModal({ request, hasManager = true, isSaving, onSubmit, onClose }) {
  const [form, setForm] = useState({
    requestDayOfOvertime: request?.requestDayOfOvertime ?? "",
    startOvertime: toLocalInput(request?.startOvertime) ?? "",
    endOvertime: toLocalInput(request?.endOvertime) ?? "",
    description: request?.description ?? "",
  });
  const [error, setError] = useState("");
  const change = (name) => (event) => setForm((f) => ({ ...f, [name]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    if (!form.requestDayOfOvertime || !form.startOvertime || !form.endOvertime) return setError("Enter the day, the start and the end.");
    if (form.endOvertime <= form.startOvertime) return setError("The end must be after the start.");
    setError("");
    return onSubmit({
      requestDayOfOvertime: form.requestDayOfOvertime,
      startOvertime: fromLocalInput(form.startOvertime),
      endOvertime: fromLocalInput(form.endOvertime),
      description: form.description.trim(),
    });
  };

  return (
    <Modal title={request ? "Change overtime request" : "File overtime request"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="leave-form">
        <label htmlFor="overtime-day">Working day</label>
        <input id="overtime-day" type="date" value={form.requestDayOfOvertime} onChange={change("requestDayOfOvertime")} />
        <label htmlFor="overtime-start">Starts</label>
        <input id="overtime-start" type="datetime-local" value={form.startOvertime} onChange={change("startOvertime")} />
        <label htmlFor="overtime-end">Ends</label>
        <input id="overtime-end" type="datetime-local" value={form.endOvertime} onChange={change("endOvertime")} />
        <label htmlFor="overtime-description">Description (optional)</label>
        <textarea id="overtime-description" rows={3} value={form.description} onChange={change("description")} />
        {!hasManager && <p className="leave-hint">You have no manager assigned yet, so nobody can approve this.</p>}
        {error && (
          <p role="alert" className="text-sm text-red-500">
            {error}
          </p>
        )}
        <div className="leave-actions">
          <button type="submit" className="leave-submit" disabled={isSaving}>
            {isSaving ? "Saving…" : request ? "Save changes" : "Send request"}
          </button>
          <button type="button" className="leave-cancel" onClick={onClose}>
            Close
          </button>
        </div>
      </form>
    </Modal>
  );
}
