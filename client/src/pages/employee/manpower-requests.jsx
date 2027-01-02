import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import PortalLayout from "../../components/employee/PortalLayout";
import DetailDrawer from "../../components/employee/DetailDrawer";
import DataTable from "../../components/datatable/DataTable";
import RequisitionModal from "../../components/manpower/RequisitionModal";
import { requisitionColumns, requisitionDetails } from "../../components/manpower/manpowerView";
import { useEmployeeAuth } from "../../context/EmployeeAuthContext";
import { employeePortal } from "../../container";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { HttpEmployeePortalRepository } from "../../infrastructure/repositories/HttpEmployeePortalRepository";

const KEY = ["employee-portal", "manpower-requisitions"];
const EDITABLE = ["Pending HR", "Returned"];

const portal = new HttpEmployeePortalRepository();
const requisitionsPage = (params) => portal.getPage("manpower-requisitions", params);
const messageOf = (error) => error?.response?.data?.message ?? "Something went wrong. Please try again.";

/** A manager's manpower requisitions: submit one, follow its approval, and edit one that was returned. */
export default function EmployeeManpowerRequests() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const { employee: me } = useEmployeeAuth();
  const [detailId, setDetailId] = useState(null);
  const [editing, setEditing] = useState(null); // null: closed, {}: new, a request: editing it
  const closeDetail = useCallback(() => setDetailId(null), []);
  const isManager = Boolean(me?.isManager);

  const { table, tableProps, rows } = useTablePage(KEY, requisitionsPage, { enabled: isManager });

  const save = useMutation({
    mutationFn: ({ id, ...fields }) =>
      id ? employeePortal.updateManpowerRequisition(id, fields) : employeePortal.submitManpowerRequisition(fields),
    onSuccess: () => {
      enqueueSnackbar("Requisition saved. It is with HR for approval.", { variant: "success" });
      queryClient.invalidateQueries({ queryKey: KEY });
      setEditing(null);
    },
    onError: (error) => enqueueSnackbar(messageOf(error), { variant: "error" }),
  });

  const columns = [
    ...requisitionColumns,
    {
      key: "actions",
      header: "Actions",
      sortable: false,
      searchable: false,
      render: (r) => (
        <div className="row-actions">
          <button type="button" className="leave-cancel" aria-label={`View ${r.jobTitle}`} onClick={() => setDetailId(r._id)}>
            View
          </button>
          {EDITABLE.includes(r.status) && (
            <button type="button" className="leave-submit" aria-label={`Edit ${r.jobTitle}`} onClick={() => setEditing(r)}>
              {r.status === "Returned" ? "Revise" : "Edit"}
            </button>
          )}
        </div>
      ),
    },
  ];

  const shown = rows.find((r) => r._id === detailId);

  return (
    <PortalLayout crumbs={[{ label: "Manpower Request" }]}>
      <section className="portal-panel portal-panel-bare" aria-labelledby="manpower-heading">
        <h2 id="manpower-heading" className="portal-panel-title">
          Manpower Requisitions
        </h2>
        {!isManager ? (
          <p className="portal-empty">{me ? "Only managers can submit a manpower requisition." : "Loading…"}</p>
        ) : (
          <>
            <div className="row-actions manpower-toolbar">
              <button type="button" className="leave-submit" onClick={() => setEditing({})}>
                New requisition
              </button>
            </div>
            <div className="attendance-table-wrap">
              <DataTable
                columns={serverColumns(columns)}
                {...tableProps}
                getRowId={(r) => r._id}
                emptyMessage={table.search ? "No requisitions match your search." : "You have not submitted any requisitions."}
              />
            </div>
          </>
        )}
      </section>

      {editing && (
        <RequisitionModal
          request={editing._id ? editing : null}
          isSaving={save.isPending}
          onSubmit={(fields) => save.mutate({ id: editing._id, ...fields })}
          onClose={() => setEditing(null)}
        />
      )}

      {shown && (
        <DetailDrawer
          title="Requisition details"
          heading={shown.jobTitle}
          status={shown.status}
          rows={requisitionDetails(shown)}
          history={shown.history}
          onClose={closeDetail}
        />
      )}
    </PortalLayout>
  );
}
