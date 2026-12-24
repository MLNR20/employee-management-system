import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import PageLayout from "../PageLayout";
import DataTable from "../datatable/DataTable";
import ResourceTabs from "./ResourceTabs";
import ResourceFormModal from "./ResourceFormModal";
import EmployeeFilterControls from "../EmployeeFilterControls";
import ExportButtons from "../ExportButtons";
import DateRangeFilter from "../DateRangeFilter";
import { useServerTable } from "../../hooks/useServerTable";
import { useAccess } from "../../hooks/useEntities";
import { resourceAccess } from "../../domain/role/access";

const noExtras = () => ({});
const noHook = () => null;
const addClass =
  "inline-flex items-center gap-2 text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5";
const plusIcon = (
  <svg className="w-4 h-4" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const editClass =
  "focus:outline-none text-white bg-purple-700 hover:bg-purple-800 focus:ring-4 focus:ring-purple-300 font-medium rounded-lg text-sm px-5 py-2.5";

/**
 * List page for any resource config (see src/resources): a server-paginated DataTable with an
 * Add button, plus Edit and Delete per row when the resource supports them
 * (it has a useUpdate / useRemove hook). A resource can add its own row buttons
 * with rowActions(row), e.g. Approve/Reject for leave requests. Resources with a shared `group`
 * are shown as one screen with a tab for each. With `modal: true`, Add and Edit open a dialog over
 * the list instead of leaving it.
 *
 * A resource whose rows belong to employees can set `employeeFilters: true` for Department and Position
 * dropdowns and an Apply button beside the table's search box (the server narrows the rows to those employees),
 *
 * With `dateRangeFilter: true`, a card above the list picks a payroll period or From and To dates.
 *
 * `summary` is a component shown over the list, for stat cards that total the records.
 *
 * `report: { fetch(params), table(records, extras, params) }` adds an Export CSV button: `fetch` gets every
 * record the search and filters match, and `table` turns them into { filename, headers, rows }.
 */
export default function ResourceListPage({ resource }) {
  const { title, singular, basePath, hooks, summary: Summary } = resource;
  const table = useServerTable();
  const [filters, setFilters] = useState({ department: "", position: "" });
  const [range, setRange] = useState({ from: "", to: "" });
  // The open add/edit dialog: null when closed, { id } while open (no id when adding).
  const [editor, setEditor] = useState(null);
  const closeEditor = useCallback(() => setEditor(null), []);
  const { setPage } = table;
  const params = useMemo(() => ({ ...table.params, ...filters, ...range }), [table.params, filters, range]);
  const { data: page, isLoading, isFetching, isPlaceholderData, error } = hooks.usePage(params);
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

  // Apply sends the choices together; the search box beside them stays live as before.
  const applyFilters = (next) => {
    setFilters(next);
    setPage(1);
  };

  const applyRange = (next) => {
    setRange(next);
    setPage(1);
  };

  // The export covers everything the search and filters match, not just the page on screen.
  const reportTable = async () => {
    const asked = { ...filters, ...range, search: table.search };
    return resource.report.table(await resource.report.fetch(asked), extras, asked);
  };
  const exportFailed = (err) =>
    Swal.fire("Could not export", err.response?.data?.message ?? "Something went wrong.", "error");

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
      summary={Summary && <Summary />}
      above={resource.dateRangeFilter && <DateRangeFilter onApply={applyRange} />}
      actions={
        (canCreate || resource.report) && (
          <div className="flex flex-row flex-wrap items-center gap-2">
            {resource.report && !extras.isLoading && (
              <ExportButtons formats={["csv"]} getTable={reportTable} onError={exportFailed} />
            )}
            {canCreate &&
              openButton(
                {},
                `${basePath}/add`,
                addClass,
                <>
                  {plusIcon}
                  {resource.addLabel ?? `Add ${singular}`}
                </>
              )}
          </div>
        )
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
        toolbar={
          resource.employeeFilters ? (
            <EmployeeFilterControls onApply={applyFilters} />
          ) : null
        }
      />
      {editor && <ResourceFormModal resource={resource} id={editor.id} onClose={closeEditor} />}
    </PageLayout>
  );
}
