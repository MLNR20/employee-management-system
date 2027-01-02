import { useEffect } from "react";
import Swal from "sweetalert2";
import ResourceForm from "./ResourceForm";
import AdminBreadcrumbs from "../AdminBreadcrumbs";

/** The add/edit form in a dialog over the list, for resources with `modal: true`. */
export default function ResourceFormModal({ resource, id, onClose }) {
  const title = `${id ? "Edit" : "Add"} ${resource.singular}`;

  useEffect(() => {
    // Escape belongs to the success or error message while one is open.
    const onKey = (event) => event.key === "Escape" && !Swal.isVisible() && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="leave-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      {/* Wider than .leave-modal's default, so the form keeps its two columns. */}
      <div className="leave-modal" style={{ maxWidth: "40rem" }} role="dialog" aria-modal="true" aria-label={title}>
        {/* The list is already behind the dialog, so its crumb only closes it. */}
        <AdminBreadcrumbs items={[{ label: resource.title, onClick: onClose }, { label: title }]} />
        <h2 className="mb-6 text-xl font-bold text-gray-900">{title}</h2>
        <ResourceForm resource={resource} id={id} onDone={onClose} onCancel={onClose} />
      </div>
    </div>
  );
}
