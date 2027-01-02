import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import PortalLayout from "../../components/employee/PortalLayout";
import DetailDrawer from "../../components/employee/DetailDrawer";
import DataTable from "../../components/datatable/DataTable";
import RequisitionReviewModal from "../../components/manpower/RequisitionReviewModal";
import { requisitionColumns, requisitionDetails } from "../../components/manpower/manpowerView";
import { useEmployeeAuth } from "../../context/EmployeeAuthContext";
import { employeePortal } from "../../container";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { HttpEmployeePortalRepository } from "../../infrastructure/repositories/HttpEmployeePortalRepository";

const KEY = ["employee-portal", "manpower-approvals"];

const portal = new HttpEmployeePortalRepository();
const approvalsPage = (params) => portal.getPage("manpower-approvals", params);
const messageOf = (error) => error?.response?.data?.message ?? "Something went wrong. Please try again.";

/** The requisitions waiting for HR or upper management, and those this employee has decided. */
export default function EmployeeManpowerApprovals() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const { employee: me } = useEmployeeAuth();
  const [detailId, setDetailId] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);
  const closeDetail = useCallback(() => setDetailId(null), []);
  const isApprover = Boolean(me?.isManpowerApprover);

  // The server sends waiting ones first.
  const { table, tableProps, rows } = useTablePage(KEY, approvalsPage, { enabled: isApprover });

  const decide = useMutation({
    mutationFn: ({ id, decision, notes }) => employeePortal.decideManpowerRequisition(id, decision, notes),
    onSuccess: (_, { decision }) => {
      enqueueSnackbar(decision === "approve" ? "Requisition approved." : "Requisition returned.", { variant: "success" });
      setReviewingId(null);
    },
    onError: (error) => enqueueSnackbar(messageOf(error), { variant: "error" }),
    // Also after a refusal: it may be because someone else decided it first.
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });

  const columns = [
    { key: "requestedByName", header: "Requested by" },
    { key: "departmentName", header: "Department" },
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
          {r.canDecide && (
            <button type="button" className="leave-submit" aria-label={`Review ${r.jobTitle}`} onClick={() => setReviewingId(r._id)}>
              Review
            </button>
          )}
        </div>
      ),
    },
  ];

  const shown = rows.find((r) => r._id === detailId);
  const reviewing = rows.find((r) => r._id === reviewingId && r.canDecide);

  return (
    <PortalLayout crumbs={[{ label: "Manpower Approval" }]}>
      <section className="portal-panel portal-panel-bare" aria-labelledby="manpower-approval-heading">
        <h2 id="manpower-approval-heading" className="portal-panel-title">
          Manpower Approval
        </h2>
        {!isApprover ? (
          <p className="portal-empty">{me ? "Only HR and upper management approve manpower requisitions." : "Loading…"}</p>
        ) : (
          <div className="attendance-table-wrap">
            <DataTable
              columns={serverColumns(columns)}
              {...tableProps}
              getRowId={(r) => r._id}
              emptyMessage={table.search ? "No requisitions match your search." : "No requisitions are waiting for you."}
            />
          </div>
        )}
      </section>

      {reviewing && (
        <RequisitionReviewModal
          request={reviewing}
          isSaving={decide.isPending}
          onDecide={decide.mutate}
          onClose={() => setReviewingId(null)}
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
