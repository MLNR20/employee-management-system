import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import PortalLayout from "../../components/employee/PortalLayout";
import DetailDrawer from "../../components/employee/DetailDrawer";
import { leaveHistory } from "../../components/employee/DetailHistory";
import DataTable from "../../components/datatable/DataTable";
import OvertimeRequestModal from "../../components/overtime/OvertimeRequestModal";
import { overtimeColumns, overtimeDetails, overtimeHistory, rangeText, statusBadge } from "../../components/overtime/overtimeView";
import { dayOf } from "../../components/employee/LeaveCalendar";
import { useEmployeeAuth } from "../../context/EmployeeAuthContext";
import { employeePortal } from "../../container";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { HttpEmployeePortalRepository } from "../../infrastructure/repositories/HttpEmployeePortalRepository";

const LEAVE_KEY = ["employee-portal", "leave-requests"];
const OVERTIME_KEY = ["employee-portal", "overtime-requests"];

const messageOf = (error) => error?.response?.data?.message ?? "Something went wrong. Please try again.";

const portal = new HttpEmployeePortalRepository();
const leavePage = (params) => portal.getPage("leave-requests", params);
const overtimePage = (params) => portal.getPage("overtime-requests", params);
const datesOf = (leave) => (leave.startDate === leave.endDate ? leave.startDate : `${leave.startDate} to ${leave.endDate}`);

/** The employee's own leave and overtime requests, newest first, with a side panel for the details. */
export default function EmployeeLeaveRequests() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const { employee: me } = useEmployeeAuth();
  const [detail, setDetail] = useState(null); // { kind: "leave" | "overtime", id }
  const [editing, setEditing] = useState(null); // null: closed, {}: new, a request: changing it
  const closeDetail = useCallback(() => setDetail(null), []);

  const types = useQuery({ queryKey: ["employee-portal", "leave-types"], queryFn: employeePortal.getLeaveTypes });
  const requests = useTablePage(LEAVE_KEY, leavePage);
  const overtime = useTablePage(OVERTIME_KEY, overtimePage);

  // The server sends them newest first.
  const leaves = requests.rows.map((r) => ({ ...r, startDate: dayOf(r.startDate), endDate: dayOf(r.endDate) }));
  const typeName = (id) => (types.data ?? []).find((t) => t._id === id)?.name ?? "Leave";

  const fail = (error) => enqueueSnackbar(messageOf(error), { variant: "error" });
  const done = (message, ...keys) => () => {
    enqueueSnackbar(message, { variant: "success" });
    keys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
  };

  const cancelLeave = useMutation({
    mutationFn: employeePortal.cancelLeave,
    onSuccess: done("Leave request cancelled.", LEAVE_KEY, ["employee-portal", "leave-balances"]),
    onError: fail,
  });
  const saveOvertime = useMutation({
    mutationFn: ({ id, ...fields }) => (id ? employeePortal.updateOvertime(id, fields) : employeePortal.fileOvertime(fields)),
    onSuccess: () => {
      done("Overtime request saved. It stays pending until your manager decides it.", OVERTIME_KEY)();
      setEditing(null);
    },
    onError: fail,
  });
  const cancelOvertime = useMutation({
    mutationFn: employeePortal.cancelOvertime,
    onSuccess: done("Overtime request cancelled.", OVERTIME_KEY),
    onError: fail,
  });

  const view = (kind, id, label) => (
    <button type="button" className="leave-cancel" aria-label={`View ${label}`} onClick={() => setDetail({ kind, id })}>
      View
    </button>
  );

  const leaveColumns = [
    { key: "type", header: "Type", accessor: (r) => typeName(r.leaveTypeId) },
    { key: "dates", header: "Dates", accessor: (r) => r.startDate, searchValue: datesOf, render: datesOf },
    { key: "days", header: "Days" },
    { key: "status", header: "Status", render: (r) => statusBadge(r.status) },
    {
      key: "actions",
      header: "Actions",
      sortable: false,
      searchable: false,
      render: (r) => (
        <div className="row-actions">
          {view("leave", r._id, `${typeName(r.leaveTypeId)}, ${r.startDate}`)}
          {r.status === "pending" && (
            <button type="button" className="leave-cancel" onClick={() => cancelLeave.mutate(r._id)} disabled={cancelLeave.isPending}>
              Cancel
            </button>
          )}
        </div>
      ),
    },
  ];

  const myOvertimeColumns = [
    ...overtimeColumns,
    {
      key: "actions",
      header: "Actions",
      sortable: false,
      searchable: false,
      render: (r) => (
        <div className="row-actions">
          {view("overtime", r._id, `overtime, ${r.requestDayOfOvertime}`)}
          {r.isApproved === "Pending" && (
            <>
              <button type="button" className="leave-cancel" onClick={() => setEditing(r)}>
                Edit
              </button>
              <button type="button" className="leave-cancel" onClick={() => cancelOvertime.mutate(r._id)} disabled={cancelOvertime.isPending}>
                Cancel
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  const leave = detail?.kind === "leave" && leaves.find((r) => r._id === detail.id);
  const extra = detail?.kind === "overtime" && overtime.rows.find((r) => r._id === detail.id);

  return (
    <PortalLayout crumbs={[{ label: "Leave", to: "/employee/leave" }, { label: "Leave Requests" }]}>
      <div className="portal-column">
        <section className="portal-panel portal-panel-bare" aria-labelledby="leave-requests-heading">
          <h2 id="leave-requests-heading" className="portal-panel-title">
            My leaves
          </h2>
          <div className="leave-file-row">
            <Link to="/employee/leave" state={{ file: true }} className="leave-submit leave-link">
              File leave
            </Link>
            <Link to="/employee/leave" className="leave-cancel leave-link">
              Back to leave calendar
            </Link>
          </div>
          <div className="attendance-table-wrap">
            <DataTable
              columns={serverColumns(leaveColumns)}
              {...requests.tableProps}
              data={leaves}
              getRowId={(r) => r._id}
              emptyMessage={requests.table.search ? "No requests match your search." : "You have not filed any leave yet."}
            />
          </div>
        </section>

        <section className="portal-panel portal-panel-bare" aria-labelledby="overtime-requests-heading">
          <h2 id="overtime-requests-heading" className="portal-panel-title">
            My overtime requests
          </h2>
          <div className="leave-file-row">
            <button type="button" className="leave-submit" onClick={() => setEditing({})}>
              File overtime
            </button>
          </div>
          <div className="attendance-table-wrap">
            <DataTable
              columns={serverColumns(myOvertimeColumns)}
              {...overtime.tableProps}
              getRowId={(r) => r._id}
              emptyMessage={overtime.table.search ? "No requests match your search." : "You have not asked for any overtime yet."}
            />
          </div>
        </section>
      </div>

      {editing && (
        <OvertimeRequestModal
          request={editing._id ? editing : undefined}
          hasManager={me?.hasManager !== false}
          isSaving={saveOvertime.isPending}
          onSubmit={(fields) => saveOvertime.mutate({ id: editing._id, ...fields })}
          onClose={() => setEditing(null)}
        />
      )}

      {leave && (
        <DetailDrawer
          title="Leave details"
          heading={typeName(leave.leaveTypeId)}
          status={leave.status}
          history={leaveHistory(leave)}
          onClose={closeDetail}
          rows={[
            ["First day", leave.startDate],
            ["Last day", leave.endDate],
            ["Days", leave.days],
            ["Filed on", (leave.dateCreated || leave.createdAt) && new Date(leave.dateCreated || leave.createdAt).toLocaleDateString()],
            ["Reason", leave.reason || "None given"],
            ["Approval", !leave.decision && leave.status === "pending" && "Waiting for your manager or HR"],
          ]}
        >
          {leave.status === "pending" && (
            <button
              type="button"
              className="leave-cancel"
              onClick={() => {
                cancelLeave.mutate(leave._id);
                closeDetail();
              }}
              disabled={cancelLeave.isPending}
            >
              Cancel this request
            </button>
          )}
        </DetailDrawer>
      )}

      {extra && (
        <DetailDrawer
          title="Overtime details"
          heading={rangeText(extra)}
          status={extra.isApproved}
          history={overtimeHistory(extra)}
          rows={overtimeDetails(extra)}
          onClose={closeDetail}
        />
      )}
    </PortalLayout>
  );
}
