import { useState } from "react";
import Modal from "../Modal";
import { MAX_TITLE_LENGTH } from "../../domain/hrTask/HrTask";
import { formatDay } from "../../domain/dashboard/overview";
import { useCreateHrTask, useHrTasks, useRemoveHrTask, useUpdateHrTask } from "../../hooks/useEntities";

const blank = { title: "", dueDate: "", isRecurring: false };

/** HR's task list: everyone who sees the dashboard may read it; with `canEdit`, tasks can be added, changed and removed. */
export default function HrTasksModal({ canEdit, onClose }) {
  const { data: tasks = [], isLoading, isError } = useHrTasks();
  const create = useCreateHrTask();
  const update = useUpdateHrTask();
  const remove = useRemoveHrTask();
  const [values, setValues] = useState(blank);
  const [editingId, setEditingId] = useState(null);
  // The task whose Remove button was pressed once: pressing it again removes it.
  const [removingId, setRemovingId] = useState(null);
  const [failure, setFailure] = useState("");
  const saving = create.isPending || update.isPending;

  const setField = (name, value) => setValues((current) => ({ ...current, [name]: value }));
  const reset = () => {
    setValues(blank);
    setEditingId(null);
    setFailure("");
  };
  const messageOf = (error, fallback) => error.response?.data?.message ?? fallback;

  const submit = async (event) => {
    event.preventDefault();
    const data = { ...values, title: values.title.trim() };
    if (!data.title || !data.dueDate) return setFailure("Give the task a title and a due date.");

    setFailure("");
    try {
      await (editingId ? update.mutateAsync({ id: editingId, data }) : create.mutateAsync(data));
      reset();
    } catch (error) {
      setFailure(messageOf(error, "The task could not be saved. Try again."));
    }
  };

  const removeTask = async (id) => {
    if (removingId !== id) return setRemovingId(id);
    setFailure("");
    try {
      await remove.mutateAsync(id);
      if (editingId === id) reset();
    } catch (error) {
      setFailure(messageOf(error, "The task could not be removed. Try again."));
    }
  };

  return (
    <Modal title="HR tasks" onClose={onClose}>
      {isLoading ? (
        <p className="dash-empty">Loading…</p>
      ) : isError ? (
        <p className="dash-error">The tasks could not be loaded.</p>
      ) : tasks.length === 0 ? (
        <p className="dash-empty">No tasks yet.</p>
      ) : (
        <ul className="dash-items hr-task-list">
          {[...tasks]
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
            .map((task) => (
              <li key={task.id} className="dash-item">
                <div className="hr-task-text">
                  <p className="dash-item-title">{task.title}</p>
                  <p className="dash-muted">
                    {formatDay(task.dueDate, { month: "short", day: "numeric", year: "numeric" })}
                    {task.isRecurring ? " · Repeats monthly" : " · One time"}
                  </p>
                </div>
                {canEdit && (
                  <div className="dash-row-actions">
                    <button
                      type="button"
                      className="dash-button dash-button-light"
                      aria-label={`Edit ${task.title}`}
                      onClick={() => {
                        setEditingId(task.id);
                        setRemovingId(null);
                        setFailure("");
                        setValues({ title: task.title, dueDate: task.dueDate, isRecurring: task.isRecurring });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="dash-button dash-button-light"
                      aria-label={`${removingId === task.id ? "Confirm removing" : "Remove"} ${task.title}`}
                      disabled={remove.isPending}
                      onClick={() => removeTask(task.id)}
                    >
                      {removingId === task.id ? "Confirm" : "Remove"}
                    </button>
                  </div>
                )}
              </li>
            ))}
        </ul>
      )}

      {canEdit ? (
        <form className="leave-form hr-task-form" noValidate onSubmit={submit}>
          <label htmlFor="hr-task-title">Title</label>
          <input
            id="hr-task-title"
            maxLength={MAX_TITLE_LENGTH}
            value={values.title}
            onChange={(e) => setField("title", e.target.value)}
          />
          <label htmlFor="hr-task-date">Due date</label>
          <input id="hr-task-date" type="date" value={values.dueDate} onChange={(e) => setField("dueDate", e.target.value)} />
          <label className="hr-task-check">
            <input type="checkbox" checked={values.isRecurring} onChange={(e) => setField("isRecurring", e.target.checked)} />
            Repeats every month
          </label>
          {failure && (
            <p className="dash-error" role="alert">
              {failure}
            </p>
          )}
          <div className="leave-actions">
            <button type="submit" className="leave-submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save changes" : "Add task"}
            </button>
            {editingId && (
              <button type="button" className="leave-cancel" onClick={reset} disabled={saving}>
                Cancel edit
              </button>
            )}
            <button type="button" className="leave-cancel" onClick={onClose}>
              Close
            </button>
          </div>
        </form>
      ) : (
        <div className="leave-actions">
          <button type="button" className="leave-cancel" onClick={onClose}>
            Close
          </button>
        </div>
      )}
    </Modal>
  );
}
