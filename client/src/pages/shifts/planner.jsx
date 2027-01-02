import { useState } from "react";
import { Link } from "react-router-dom";
import PageLayout from "../../components/PageLayout";
import ShiftHoursReport from "../../components/ShiftHoursReport";
import DataTable from "../../components/datatable/DataTable";
import Avatar from "../../components/Avatar";
import StatCard from "../../components/StatCard";
import { shiftPeriod } from "../../domain/shift/shiftPeriod";
import { useAccess, useAssignShiftToMany, useEmployees, useShiftAssignments, useWorkShifts } from "../../hooks/useEntities";
import { describeDays, describeHours } from "../../domain/shift/WorkShift";
import { scheduleOn, toDay } from "../../domain/shift/schedule";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { plannerPage } from "../../infrastructure/repositories/tablePages";

const inputClass = "bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-lg block w-full p-2.5";
const labelClass = "block mb-2 text-sm font-medium text-gray-900";
const NONE = "none"; // the "no shift yet" filter

/**
 * Who is on which shift today, and putting several employees on one at once. Each assignment is kept
 * as history: moving someone adds a new one from the chosen day.
 */
export default function ShiftPlanner() {
  const today = toDay();
  const employees = useEmployees();
  const shifts = useWorkShifts();
  const assignments = useShiftAssignments();
  const assign = useAssignShiftToMany();
  const { can } = useAccess();

  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState([]);
  const [shiftId, setShiftId] = useState("");
  const [startsOn, setStartsOn] = useState(today);
  const [result, setResult] = useState(null);
  const [reportFor, setReportFor] = useState(null);

  // Under the "shift-assignments" key, so assigning refetches the page.
  const { table, page, tableProps } = useTablePage(["shift-assignments", "planner"], plannerPage, {
    filters: { shift: filter, on: today },
  });

  const queries = [employees, shifts, assignments];
  const failed = queries.find((query) => query.isError);
  const loading = queries.some((query) => query.isLoading);

  // A deleted shift is no longer listed, but old assignments still point at it.
  const shiftById = new Map((shifts.data ?? []).map((shift) => [shift.id, shift]));
  const shiftName = (id) => shiftById.get(id)?.name ?? "Deleted shift";

  const withSchedule = (employee) => {
    const history = (assignments.data ?? []).filter((a) => a.employeeId === employee.id);
    return { employee, history, ...scheduleOn(history, today) };
  };
  const rows = (employees.data ?? []).filter((employee) => employee.isActive !== false).map(withSchedule);
  const visible = tableProps.data.map(withSchedule);

  // Everyone on a night or mid shift today, whatever the search and filter show.
  const onPeriod = (period) =>
    failed
      ? "-"
      : rows.filter(({ current }) => {
          const shift = current && shiftById.get(current.shiftId);
          return shift && shiftPeriod(shift) === period;
        }).length;

  const nameById = new Map(rows.map(({ employee }) => [employee.id, employee.fullName]));
  const canAssign = can("shift-assignments:create");
  const canSeeHours = can("attendance:view");
  const report = rows.find(({ employee }) => employee.id === reportFor);

  const toggle = (id) =>
    setSelected((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  // The header box covers everyone matching the search and filter, on this page or another.
  const selectAll = () => {
    const ids = page?.matchingIds ?? [];
    const all = ids.length > 0 && ids.every((id) => selected.includes(id));
    return (
      <input
        type="checkbox"
        aria-label="Select all matching employees"
        checked={all}
        onChange={() =>
          setSelected((was) => (all ? was.filter((id) => !ids.includes(id)) : [...new Set([...was, ...ids])]))
        }
      />
    );
  };

  const columns = [
    canAssign && {
      key: "select",
      header: selectAll,
      sortable: false,
      searchable: false,
      render: ({ employee }) => (
        <input
          type="checkbox"
          aria-label={`Select ${employee.fullName}`}
          checked={selected.includes(employee.id)}
          onChange={() => toggle(employee.id)}
        />
      ),
    },
    {
      key: "profile",
      header: "Profile",
      sortable: false,
      searchable: false,
      render: ({ employee }) => <Avatar firstName={employee.first_name} seed={employee.id} />,
    },
    {
      key: "employee",
      header: "Employee",
      accessor: ({ employee }) => employee.fullName,
      render: ({ employee }) => <span className="font-medium text-gray-900">{employee.fullName}</span>,
    },
    {
      key: "currentShift",
      header: "Current shift",
      accessor: ({ current }) => (current ? shiftName(current.shiftId) : ""),
      searchable: false,
      render: ({ current }) => {
        if (!current) return <span className="text-gray-400">No shift yet</span>;
        const shift = shiftById.get(current.shiftId);
        return (
          <>
            <div className="text-gray-900">{shiftName(current.shiftId)}</div>
            {shift && (
              <div className="text-xs text-gray-500">
                {describeHours(shift)}, {describeDays(shift.workDays)}
              </div>
            )}
          </>
        );
      },
    },
    {
      key: "nextChange",
      header: "Next change",
      sortable: false,
      searchable: false,
      render: ({ next }) => (next ? `${shiftName(next.shiftId)} from ${next.effectiveFrom}` : "—"),
    },
    canSeeHours && {
      key: "hours",
      header: "Hours",
      sortable: false,
      searchable: false,
      render: ({ employee, history }) =>
        history.length > 0 && (
          <button type="button" onClick={() => setReportFor(employee.id)} className="text-blue-700 hover:underline">
            View hours
          </button>
        ),
    },
  ].filter(Boolean);

  const submit = async (event) => {
    event.preventDefault();
    // Whoever is already on this shift on the chosen day needs no new assignment.
    const already = selected.filter((id) => {
      const history = rows.find(({ employee }) => employee.id === id)?.history ?? [];
      return scheduleOn(history, startsOn).current?.shiftId === shiftId;
    });
    const employeeIds = selected.filter((id) => !already.includes(id));
    const outcome = await assign.mutateAsync({ employeeIds, shiftId, effectiveFrom: startsOn });

    setResult({ ...outcome, already: already.length, shift: shiftName(shiftId), startsOn });
    setSelected(outcome.failed.map(({ employeeId }) => employeeId)); // left ticked to try again
  };

  return (
    <PageLayout
      bare
      title="Shift Planner"
      heading="Shifts"
      summary={
        <div className="stat-grid">
          <StatCard label="Night shift" value={onPeriod("night")} note="Employees on it today" loading={loading} icon="moon" tone="purple" />
          <StatCard label="Mid shift" value={onPeriod("mid")} note="Employees on it today" loading={loading} icon="sun" tone="orange" />
        </div>
      }
    >
      {failed && <p className="mb-4 text-sm text-red-500">{failed.error.response?.data?.message ?? failed.error.message}</p>}

      {canAssign && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-4 mb-4">
          <div>
            <label htmlFor="assign-shift" className={labelClass}>Shift to assign</label>
            <select id="assign-shift" value={shiftId} onChange={(e) => setShiftId(e.target.value)} className={inputClass} style={{ paddingRight: "2.5rem" }}>
              <option value="">Choose a shift</option>
              {(shifts.data ?? []).filter((shift) => shift.isActive !== false).map((shift) => (
                <option key={shift.id} value={shift.id}>
                  {shift.name} ({describeHours(shift)}, {describeDays(shift.workDays)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="assign-from" className={labelClass}>Starts on</label>
            <input id="assign-from" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={inputClass} />
          </div>
          <button
            type="submit"
            disabled={!shiftId || !startsOn || selected.length === 0 || assign.isPending}
            style={{ opacity: !shiftId || !startsOn || selected.length === 0 || assign.isPending ? 0.5 : 1 }}
            className="text-white bg-blue-700 hover:bg-blue-800 font-medium rounded-lg text-sm px-5 py-2.5"
          >
            {assign.isPending ? "Assigning..." : `Assign to ${selected.length} selected`}
          </button>
          {shifts.data?.length === 0 && (
            <Link to="/work-shifts/add" className="text-sm text-blue-700 underline">Create a work shift first</Link>
          )}
        </form>
      )}

      {result && (
        <div role="status" className="mb-4 text-sm">
          <p className="text-gray-900">
            Assigned {result.assigned.length} to {result.shift} from {result.startsOn}.
            {result.already > 0 && ` ${result.already} already had it.`}
          </p>
          {result.failed.map(({ employeeId, message }) => (
            <p key={employeeId} className="text-red-500">{nameById.get(employeeId)}: {message}</p>
          ))}
        </div>
      )}

      {report && report.history.length > 0 && (
        <ShiftHoursReport
          key={reportFor}
          name={report.employee.fullName}
          assignments={report.history}
          shiftName={shiftName}
          onClose={() => setReportFor(null)}
        />
      )}

      <div className="overflow-x-auto">
        <DataTable
          columns={serverColumns(columns)}
          {...tableProps}
          data={visible}
          getRowId={({ employee }) => employee.id}
          isLoading={loading || tableProps.isLoading}
          emptyMessage="No employees match."
          toolbar={
            <select
              aria-label="Filter by current shift"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                table.setPage(1);
              }}
              className={inputClass}
              style={{ maxWidth: "16rem" }}
            >
              <option value="">All current shifts</option>
              <option value={NONE}>No shift yet</option>
              {(shifts.data ?? []).map((shift) => (
                <option key={shift.id} value={shift.id}>{shift.name}</option>
              ))}
            </select>
          }
        />
      </div>
    </PageLayout>
  );
}
