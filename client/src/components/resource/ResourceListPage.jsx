import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import PageLayout from "../PageLayout";
import DataTable from "../datatable/DataTable";
import ResourceTabs from "./ResourceTabs";
import ResourceFormModal from "./ResourceFormModal";
import { useServerTable } from "../../hooks/useServerTable";
import { useAccess } from "../../hooks/useEntities";
import { resourceAccess } from "../../domain/role/access";

const noExtras = () => ({});
const noHook = () => null;
const addClass =
  "text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5";
const editClass =
  "focus:outline-none text-white bg-purple-700 hover:bg-purple-800 focus:ring-4 focus:ring-purple-300 font-medium rounded-lg text-sm px-5 py-2.5";

/**
 * List page for any resource config (see src/resources): a server-paginated DataTable with an
 * Add button, plus Edit and Delete per row when the resource supports them
 * (it has a useUpdate / useRemove hook). A resource can add its own row buttons
 * with rowActions(row), e.g. Approve/Reject for leave requests. Resources with a shared `group`
 * are shown as one screen with a tab for each. With `modal: true`, Add and Edit open a dialog over
 * the list instead of leaving it.
 */
export default function ResourceListPage({ resource }) {
  const { title, singular, basePath, hooks } = resource;
  const table = useServerTable();
  // The open add/edit dialog: null when closed, { id } while open (no id when adding).
  const [editor, setEditor] = useState(null);
  const closeEditor = useCallback(() => setEditor(null), []);
  const { data: page, isLoading, isFetching, isPlaceholderData, error } = hooks.usePage(table.params);
  const remove = (hooks.useRemove ?? noHook)();
  const extras = (resource.useExtras ?? noExtras)(); // e.g. lookup lists for readable columns
  // Buttons show when the resource supports the action and the administrator may take it.
  const { can } = useAccess();
  const access = resourceAccess(resource);
  const canCreate = Boolean(hooks.useCreate) && can(access.create);
  const canEdit = Boolean(hooks.useUpdate) && can(access.edit);
  const canDelete = Boolean(hooks.useRemove) && can(access.remove);

  const confirmDelete = (id) =>
    Swal.fire({
      title: "Are you sure?",
      text: resource.deleteNote ?? "This action cannot be undone.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Delete",
    }).then((result) => {
      if (!result.isConfirmed) return;
      remove.mutate(id, {
        onSuccess: () => Swal.fire(`${singular} deleted!`, `The ${singular.toLowerCase()} has been removed.`, "success"),
        onError: (err) =>
          Swal.fire("Could not delete", err.response?.data?.message ?? "Something went wrong.", "error"),
      });
    });

  // A dialog button for modal resources, a link to the add/edit page for the others.
  const openButton = (target, to, className, label) =>
    resource.modal ? (
      <button type="button" className={className} onClick={() => setEditor(target)}>
        {label}
      </button>
    ) : (
      <Link to={to} className={className}>
        {label}
      </Link>
    );

  const hasOperations = canEdit || canDelete || Boolean(resource.rowActions);

  const columns = [
    { key: "index", header: "#", sortable: false, searchable: false, render: (_, index) => index + 1 },
    ...resource.columns(extras),
    ...(hasOperations
      ? [
          {
            key: "operations",
            header: "Operations",
            render: (row) => (
              <div className="flex flex-row gap-2">
                {resource.rowActions?.(row, extras)}
                {canDelete && (
                  <button
                    className="focus:outline-none text-white bg-red-700 hover:bg-red-800 focus:ring-4 focus:ring-red-300 font-medium rounded-lg text-sm px-5 py-2.5"
                    onClick={() => confirmDelete(row.id)}
                  >
                    Delete
                  </button>
                )}
                {canEdit && openButton({ id: row.id }, `${basePath}/edit/${row.id}`, editClass, "Edit")}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <PageLayout
      title={resource.group?.title ?? title}
      actions={
        canCreate && openButton({}, `${basePath}/add`, addClass, resource.addLabel ?? `Add ${singular}`)
      }
    >
      {resource.group && <ResourceTabs group={resource.group} />}
      <DataTable
        columns={columns}
        data={page?.items ?? []}
        total={page?.total ?? 0}
        server={table}
        // Waits for the lookup lists too, so names never show as "(removed)" while they load.
        isLoading={isLoading || Boolean(extras.isLoading)}
        isFetching={isFetching}
        isRendering={isPlaceholderData}
        error={error}
        emptyMessage="No records found."
      />
      {editor && <ResourceFormModal resource={resource} id={editor.id} onClose={closeEditor} />}
    </PageLayout>
  );
}
