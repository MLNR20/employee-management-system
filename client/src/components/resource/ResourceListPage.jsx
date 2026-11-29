import { Link, useLocation } from "react-router-dom";
import Swal from "sweetalert2";
import PageLayout from "../PageLayout";
import DataTable from "../datatable/DataTable";
import { useServerTable } from "../../hooks/useServerTable";
import { useAccess } from "../../hooks/useEntities";
import { resourceAccess } from "../../domain/role/access";

const noExtras = () => ({});
const noHook = () => null;

/**
 * List page for any resource config (see src/resources): a server-paginated DataTable with an
 * Add button, plus Edit and Delete per row when the resource supports them
 * (it has a useUpdate / useRemove hook). A resource can add its own row buttons
 * with rowActions(row), e.g. Approve/Reject for leave requests.
 *
 * copy shows the resource's second list (resource.listCopy): its own title, with the Add button
 * between the title and the table instead of beside the title.
 */
export default function ResourceListPage({ resource, copy = false }) {
  const { singular, basePath, hooks } = resource;
  const title = copy ? resource.listCopy.title : resource.title;
  // The add and edit views return to the list they were opened from.
  const { pathname } = useLocation();
  const table = useServerTable();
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
                {canEdit && (
                  <Link
                    to={`${basePath}/edit/${row.id}`}
                    state={{ from: pathname }}
                    className="focus:outline-none text-white bg-purple-700 hover:bg-purple-800 focus:ring-4 focus:ring-purple-300 font-medium rounded-lg text-sm px-5 py-2.5"
                  >
                    Edit
                  </Link>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  const addButton = canCreate && (
    <Link
      to={`${basePath}/add`}
      state={{ from: pathname }}
      className="inline-block text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5"
    >
      {resource.addLabel ?? `Add ${singular}`}
    </Link>
  );

  return (
    <PageLayout title={title} actions={!copy && addButton}>
      {copy && addButton && <div className="mb-6">{addButton}</div>}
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
    </PageLayout>
  );
}
