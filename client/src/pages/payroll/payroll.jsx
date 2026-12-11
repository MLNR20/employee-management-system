import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar_DS from "../../components/navbar_ds";
import SideBar from "../../components/sidebar";
import Card from "../../components/Card";
import StatCard from "../../components/StatCard";
import DataTable from "../../components/datatable/DataTable";
import { usePayroll, usePayrollPeriods } from "../../hooks/useEntities";
import { defaultPeriod, startedPeriods } from "../../domain/payroll/periods";

const money = (value) =>
  value === undefined || value === null
    ? "-"
    : Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const showTime = (value) =>
  value ? new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) : "-";

const inputClass = "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-2.5";


const columns = [
  { key: "index", header: "#", sortable: false, searchable: false, render: (_, index) => index + 1 },
  {
    key: "employeeName",
    header: "Employee",
    render: (row) => (
      <>
        <span className="block font-medium text-gray-900">{row.employeeName}</span>
        <span className="block text-xs text-gray-500">{row.email}</span>
      </>
    ),
  },
  { key: "department", header: "Department", render: (row) => row.department || "—" },
  {
    key: "hourlyRate",
    header: "Hourly Rate",
    render: (row) => (row.hourlyRate === null ? "Not set" : money(row.hourlyRate)),
  },
  { key: "daysWorked", header: "Days" },
  { key: "hoursWorked", header: "Hours", render: (row) => money(row.hoursWorked) },
  { key: "lateMinutes", header: "Late (min)" },
  { key: "basicPay", header: "Basic Pay", render: (row) => money(row.basicPay) },
  { key: "overtimePay", header: "Overtime", render: (row) => money(row.overtimePay) },
  { key: "nightPay", header: "Night Diff.", render: (row) => money(row.nightPay) },
  { key: "holidayPay", header: "Holiday", render: (row) => money(row.holidayPay) },
  { key: "grossPay", header: "Gross Pay", render: (row) => money(row.grossPay) },
  { key: "totalDeductions", header: "Deductions", render: (row) => money(row.totalDeductions) },
  { key: "netPay", header: "Net Pay", render: (row) => <span className="font-semibold text-gray-900">{money(row.netPay)}</span> },
];

/**
 * HR's payroll view, laid out like Employees Management: stat cards, then a searchable, sortable,
 * paged table with each employee's hourly rate, days and hours worked and gross pay. "View days" shows
 * the day-by-day records behind one employee's pay. Only administrators with salary-rates:view get here
 * (the route is guarded and the server refuses everyone else).
 */
export default function Payroll() {
  const periods = usePayrollPeriods();
  const schedule = startedPeriods(periods.data ?? []);
  const [periodId, setPeriodId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const selected = schedule.find((item) => item.id === periodId) ?? defaultPeriod(schedule);
  const period = { from: selected?.from, to: selected?.to };
  const { data: report, isLoading: loadingReport, isPlaceholderData, error: reportError } = usePayroll(period);
  const isLoading = periods.isLoading || loadingReport;
  const error = periods.error ?? reportError;

  const rows = report?.data ?? [];
  // The totals on hand while another period loads belong to the old one.
  const loadingTotals = isLoading || isPlaceholderData;
  const open = rows.find((row) => row.employeeId === openId);

  const tableColumns = [
    ...columns,
    {
      key: "days",
      header: "Records",
      sortable: false,
      searchable: false,
      render: (row) => (
        <button
          type="button"
          className="text-white bg-purple-700 hover:bg-purple-800 focus:ring-4 focus:ring-purple-300 font-medium rounded-lg text-sm px-4 py-2"
          aria-expanded={openId === row.employeeId}
          onClick={() => setOpenId(openId === row.employeeId ? null : row.employeeId)}
        >
          {openId === row.employeeId ? "Hide days" : "View days"}
        </button>
      ),
    },
  ];

  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        <div className="stat-grid mt-14">
          <StatCard value={report?.totals.employees ?? "-"} label={report?.totals.employees === 1 ? "employee" : "employees"} hint="this period" loading={loadingTotals} icon="users" />
          <StatCard value={report ? money(report.totals.hoursWorked) : "-"} label="hours" hint="worked this period" loading={loadingTotals} icon="clock" accent="purple" />
          <StatCard value={report ? money(report.totals.grossPay) : "-"} label="gross" hint="pay this period" loading={loadingTotals} icon="banknotes" accent="yellow" />
          <StatCard value={report ? money(report.totals.netPay) : "-"} label="net" hint="pay this period" loading={loadingTotals} icon="banknotes" accent="green" />
        </div>

        <Card
          title="Payroll"
          className="mt-6"
          actions={
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <span>Payroll period</span>
              <select
                aria-label="Payroll period"
                value={selected?.id ?? ""}
                disabled={!selected}
                onChange={(e) => {
                  setPeriodId(e.target.value);
                  setOpenId(null);
                }}
                className={inputClass}
              >
                {schedule.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          }
        >
          <p className="mb-4 text-sm text-gray-500">
            Basic pay is the hours worked each day at the hourly rate HR assigned for that day. Gross pay adds overtime
            (+25%, or +30% on a holiday), night differential (+10%, 10 PM to 6 AM) and holiday pay (+100% regular, +30%
            special). Net pay is gross pay less the{" "}
            <Link to="/payroll-deductions" className="text-blue-700 hover:underline">
              deductions
            </Link>{" "}
            in force now. Shown to HR only.
          </p>
          <DataTable
            columns={tableColumns}
            data={rows}
            getRowId={(row) => row.employeeId}
            isLoading={isLoading}
            isRendering={isPlaceholderData}
            error={error}
            pageSizeOptions={[7, 10, 25]}
            initialPageSize={7}
            emptyMessage="No employees to show for this period."
          />
        </Card>

        {open && (
          <Card title={`${open.employeeName}: days in ${selected.label}`} className="mt-6">
            <p className="mb-4 text-sm text-gray-700">
              {open.deductions.length === 0
                ? "No deductions."
                : `Deductions: ${open.deductions.map((d) => `${d.name} ${money(d.amount)}`).join(", ")}.`}
            </p>
            {open.days.length === 0 ? (
              <p className="text-sm text-gray-500">No attendance records in this period.</p>
            ) : (
              <table className="w-full text-sm text-left text-gray-500">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-6 py-3">Date</th>
                    <th className="px-6 py-3">Time in</th>
                    <th className="px-6 py-3">Time out</th>
                    <th className="px-6 py-3">Hours</th>
                    <th className="px-6 py-3">Rate</th>
                    <th className="px-6 py-3">Late (min)</th>
                    <th className="px-6 py-3">OT (h)</th>
                    <th className="px-6 py-3">Night (h)</th>
                    <th className="px-6 py-3">Holiday</th>
                    <th className="px-6 py-3">Pay</th>
                  </tr>
                </thead>
                <tbody>
                  {open.days.map((record) => (
                    <tr key={record.date} className="odd:bg-white even:bg-gray-50">
                      <td className="px-6 py-4">{record.date}</td>
                      <td className="px-6 py-4">{showTime(record.timeIn)}</td>
                      <td className="px-6 py-4">{showTime(record.timeOut)}</td>
                      <td className="px-6 py-4">{record.hoursWorked === null ? "In progress" : money(record.hoursWorked)}</td>
                      <td className="px-6 py-4">{money(record.hourlyRate)}</td>
                      <td className="px-6 py-4">{record.lateMinutes}</td>
                      <td className="px-6 py-4">{record.overtimeHours}</td>
                      <td className="px-6 py-4">{record.nightHours}</td>
                      <td className="px-6 py-4 capitalize">{record.holidayType ?? "-"}</td>
                      <td className="px-6 py-4 text-gray-900">{money(record.pay)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
