import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import PortalLayout from "../../components/employee/PortalLayout";
import DetailDrawer from "../../components/employee/DetailDrawer";
import { leaveHistory } from "../../components/employee/DetailHistory";
import DataTable from "../../components/datatable/DataTable";
import OvertimeFeedbackModal from "../../components/overtime/OvertimeFeedbackModal";
import { overtimeColumns, overtimeDetails, overtimeHistory, rangeText, statusBadge } from "../../components/overtime/overtimeView";
import { dayOf } from "../../components/employee/LeaveCalendar";
import { useEmployeeAuth } from "../../context/EmployeeAuthContext";
import { employeePortal } from "../../container";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { HttpEmployeePortalRepository } from "../../infrastructure/repositories/HttpEmployeePortalRepository";

const LEAVE_KEY = ["employee-portal", "team-leave-requests"];
const OVERTIME_KEY = ["employee-portal", "team-overtime-requests"];

const messageOf = (error) => error?.response?.data?.message ?? "Something went wrong. Please try again.";

const datesOf = (leave) => (leave.startDate === leave.endDate ? leave.startDate : `${leave.startDate} to ${leave.endDate}`);

const portal = new HttpEmployeePortalRepository();
const leavePage = (params) => portal.getPage("team/leave-requests", params);
const overtimePage = (params) => portal.getPage("team/overtime-requests", params);

/**
 * A manager's direct reports' leave and overtime. Requests can be read, approved or declined; nothing an
 * employee filed can be edited here.
 */
export default function EmployeeLeaveApproval() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const { employee: me } = useEmployeeAuth();
  const [detail, setDetail] = useState(null); // { kind, id }
  const [reviewing, setReviewing] = useState(null); // the overtime request being decided
  const closeDetail = useCallback(() => setDetail(null), []);
  const isManager = Boolean(me?.isManager);

  const leave = useTablePage(LEAVE_KEY, leavePage, { enabled: isManager });
  const overtime = useTablePage(OVERTIME_KEY, overtimePage, { enabled: isManager });

  // The server sends waiting requests first.
  const leaves = leave.rows.map((r) => ({ ...r, startDate: dayOf(r.startDate), endDate: dayOf(r.endDate) }));
  const extras = overtime.rows;

  const decided = (message, queryKey) => () => {
    enqueueSnackbar(message, { variant: "success" });
    queryClient.invalidateQueries({ queryKey });
  };
  const fail = (error) => enqueueSnackbar(messageOf(error), { variant: "error" });

  const decideLeave = useMutation({
    mutationFn: ({ id, decision }) => employeePortal.decideTeamLeave(id, decision),
    onSuccess: (_, { decision }) => decided(decision === "approve" ? "Leave approved." : "Leave rejected.", LEAVE_KEY)(),
    onError: fail,
  });
  const decideOvertime = useMutation({
    mutationFn: ({ overtimeRequestId, decision, notes }) => employeePortal.decideTeamOvertime(overtimeRequestId, decision, notes),
    onSuccess: (_, { decision }) => {
      decided(decision === "approve" ? "Overtime approved." : "Overtime declined.", OVERTIME_KEY)();
      setReviewing(null);
    },
    onError: fail,
  });

  const view = (kind, id, label) => (
    <button type="button" className="leave-cancel" aria-label={`View ${label}`} onClick={() => setDetail({ kind, id })}>
      View
    </button>
  );

  const actions = (render) => ({ key: "actions", header: "Actions", sortable: false, searchable: false, render });

  const leaveColumns = [
    { key: "employeeName", header: "Employee" },
    { key: "leaveTypeName", header: "Type" },
    { key: "dates", header: "Dates", accessor: (r) => r.startDate, searchValue: datesOf, render: datesOf },
    { key: "days", header: "Days" },
    { key: "status", header: "Status", render: (r) => statusBadge(r.status) },
    actions((r) => (
      <div className="row-actions">
        {view("leave", r._id, `${r.employeeName}'s leave, ${r.startDate}`)}
        {r.status === "pending" &&
          ["approve", "reject"].map((decision) => (
            <button
              key={decision}
              type="button"
              className={decision === "approve" ? "leave-submit" : "leave-cancel"}
              disabled={decideLeave.isPending}
              onClick={() =>
                window.confirm(`${decision === "approve" ? "Approve" : "Reject"} ${r.employeeName}'s leave, ${datesOf(r)}?`) &&
                decideLeave.mutate({ id: r._id, decision })
              }
            >
              {decision === "approve" ? "Approve" : "Reject"}
            </button>
          ))}
      </div>
    )),
  ];

  const teamOvertimeColumns = [
    { key: "employeeName", header: "Employee" },
    ...overtimeColumns,
    actions((r) => (
      <div className="row-actions">
        {view("overtime", r._id, `${r.employeeName}'s overtime, ${r.requestDayOfOvertime}`)}
        {r.isApproved === "Pending" && (
          <button type="button" className="leave-submit" onClick={() => setReviewing(r)}>
            Review
          </button>
        )}
      </div>
    )),
  ];

  const shownLeave = detail?.kind === "leave" && leaves.find((r) => r._id === detail.id);
  const shownOvertime = detail?.kind === "overtime" && extras.find((r) => r._id === detail.id);

  return (
    <PortalLayout crumbs={[{ label: "Leave Approval" }]}>
      {!isManager ? (
        <section className="portal-panel">
          <h2 className="portal-panel-title">Leave Approval</h2>
          <p className="portal-empty">{me ? "Only managers have requests to approve." : "Loading…"}</p>
        </section>
      ) : (
        <div className="portal-column">
          <section className="portal-panel portal-panel-bare" aria-labelledby="team-leave-heading">
            <h2 id="team-leave-heading" className="portal-panel-title">
              Leave Approval
            </h2>
            <div className="attendance-table-wrap">
              <DataTable
                columns={serverColumns(leaveColumns)}
                {...leave.tableProps}
                data={leaves}
                getRowId={(r) => r._id}
                emptyMessage={leave.table.search ? "No requests match your search." : "Your team has not filed any leave."}
              />
            </div>
          </section>

          <section className="portal-panel portal-panel-bare" aria-labelledby="team-overtime-heading">
            <h2 id="team-overtime-heading" className="portal-panel-title">
              Overtime approval
            </h2>
            <div className="attendance-table-wrap">
              <DataTable
                columns={serverColumns(teamOvertimeColumns)}
                {...overtime.tableProps}
                getRowId={(r) => r._id}
                emptyMessage={overtime.table.search ? "No requests match your search." : "Your team has not asked for any overtime."}
              />
            </div>
          </section>
        </div>
      )}

      {reviewing && (
        <OvertimeFeedbackModal
          overtimeRequestId={reviewing._id}
          summary={`${reviewing.employeeName}, ${reviewing.requestDayOfOvertime}, ${rangeText(reviewing)}`}
          isSaving={decideOvertime.isPending}
          onDecide={decideOvertime.mutate}
          onClose={() => setReviewing(null)}
        />
      )}

      {shownLeave && (
        <DetailDrawer
          title="Leave details"
          heading={`${shownLeave.employeeName} · ${shownLeave.leaveTypeName}`}
          status={shownLeave.status}
          onClose={closeDetail}
          rows={[
            ["First day", shownLeave.startDate],
            ["Last day", shownLeave.endDate],
            ["Days", shownLeave.days],
            ["Reason", shownLeave.reason || "None given"],
          ]}
          history={leaveHistory(shownLeave, shownLeave.employeeName)}
        />
      )}

      {shownOvertime && (
        <DetailDrawer
          title="Overtime details"
          heading={`${shownOvertime.employeeName} · ${rangeText(shownOvertime)}`}
          status={shownOvertime.isApproved}
          history={overtimeHistory(shownOvertime, shownOvertime.employeeName)}
          rows={overtimeDetails(shownOvertime)}
          onClose={closeDetail}
        />
      )}
    </PortalLayout>
  );
}
