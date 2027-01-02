import {
  useAttendance,
  useAttendancePage,
  useAttendanceRecord,
  useCreateAttendance,
  useUpdateAttendance,
  useRemoveAttendance,
  useEmployees,
  useCan,
  fetchAttendanceReport,
} from "../hooks/useEntities";
import { nameOf, lookups } from "./shared";

// Only active employees can be picked.
const employeeOption = { useList: useEmployees, value: (e) => e.id, label: (e) => e.fullName, offer: (e) => e.isActive !== false };

const money = (value) =>
  value === undefined || value === null
    ? ""
    : Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const showTime = (value) => (value ? value.replace("T", " ") : "");

// The recorded times must run in order. The server checks too; this just says so before saving.
const TIME_LABELS = { timeIn: "time in", lunchOut: "lunch out", lunchIn: "lunch in", timeOut: "time out" };

const notBefore = (field, label, earlierFields) => (value, all) => {
  if (!value) return undefined;
  const tooEarly = earlierFields.find((earlier) => all[earlier] && value < all[earlier]);
  return tooEarly ? `${label} cannot be before ${TIME_LABELS[tooEarly]}.` : undefined;
};

/** The exported file: one row per record, with the rate and pay columns only for those who see them. */
export const attendanceReportTable = (records, { employees, canSeeRates }, { from, to } = {}) => ({
  filename: ["attendance", from && `from-${from}`, to && `to-${to}`, !from && !to && "all-dates"].filter(Boolean).join("-"),
  headers: [
    "Employee code",
    "Employee",
    "Date",
    "Time in",
    "Lunch out",
    "Lunch in",
    "Time out",
    "Hours",
    "Overtime (h)",
    "Night (h)",
    "Night diff.",
    "Holiday",
    "Lunch (min)",
    "Overbreak (min)",
    ...(canSeeRates ? ["Hourly rate", "Basic pay"] : []),
  ],
  rows: records.map((r) => [
    nameOf(employees, r.employeeId, (e) => e.employmentCode),
    nameOf(employees, r.employeeId, (e) => e.fullName),
    r.date,
    showTime(r.timeIn),
    showTime(r.lunchOut),
    showTime(r.lunchIn),
    showTime(r.timeOut),
    typeof r.hoursWorked === "number" ? r.hoursWorked.toFixed(2) : "Still in",
    r.overtimeHours,
    r.nightHours,
    r.nightDifferential ? "Yes" : "No",
    r.isHoliday ? "Yes" : "No",
    r.lunchTime,
    r.overbreak,
    ...(canSeeRates ? [r.hourlyRate, r.pay] : []),
  ]),
});

/**
 * Daily time records: time in, lunch out and in, time out, and the hours worked (worked out by
 * the server). The hourly rate and the pay it earns are salary information: those two columns
 * only exist for HR (salary-rates:view). The form has no rate field, since only HR sets rates.
 */
export const attendanceResource = {
  key: "attendance",
  title: "Attendance",
  singular: "Attendance Record",
  addLabel: "Add Record",
  basePath: "/attendance",
  employeeFilters: true, // Department and Position dropdowns and Apply beside the search box
  dateRangeFilter: true, // a card above the list: payroll period, From and To
  report: { fetch: (params) => fetchAttendanceReport(params), table: attendanceReportTable },
  hooks: {
    useList: useAttendance,
    usePage: useAttendancePage,
    useOne: useAttendanceRecord,
    useCreate: useCreateAttendance,
    useUpdate: useUpdateAttendance,
    useRemove: useRemoveAttendance,
  },
  useExtras: () => ({
    ...lookups({ employees: useEmployees() }),
    canSeeRates: useCan("salary-rates:view").allowed,
  }),
  columns: ({ employees, canSeeRates }) => [
    { key: "employee", header: "Employee", accessor: (r) => nameOf(employees, r.employeeId, (e) => e.fullName) },
    { key: "date", header: "Date", sortKey: "date" },
    { key: "timeIn", header: "Time in", sortKey: "timeIn", render: (r) => showTime(r.timeIn) },
    { key: "lunchOut", header: "Lunch out", render: (r) => showTime(r.lunchOut) },
    { key: "lunchIn", header: "Lunch in", render: (r) => showTime(r.lunchIn) },
    { key: "timeOut", header: "Time out", sortKey: "timeOut", render: (r) => showTime(r.timeOut) },
    {
      key: "hoursWorked",
      header: "Hours",
      sortKey: "hoursWorked",
      render: (r) => (typeof r.hoursWorked === "number" ? r.hoursWorked.toFixed(2) : "Still in"),
    },
    { key: "overtimeHours", header: "Overtime (h)", sortKey: "overtimeHours" },
    { key: "nightHours", header: "Night (h)", sortKey: "nightHours" },
    {
      key: "nightDifferential",
      header: "Night diff.",
      accessor: (r) => (r.nightDifferential ? "Yes" : "No"),
    },
    { key: "isHoliday", header: "Holiday", accessor: (r) => (r.isHoliday ? "Yes" : "No") },
    { key: "lunchTime", header: "Lunch (min)", sortKey: "lunchTime" },
    { key: "overbreak", header: "Overbreak (min)", sortKey: "overbreak" },
    ...(canSeeRates
      ? [
          { key: "hourlyRate", header: "Hourly rate", sortKey: "hourlyRate", render: (r) => money(r.hourlyRate) },
          { key: "pay", header: "Basic pay", accessor: (r) => r.pay, render: (r) => money(r.pay) },
        ]
      : []),
  ],
  fields: [
    { name: "employeeId", label: "Employee", type: "select", required: true, lockOnEdit: true, optionsFrom: employeeOption },
    { name: "timeIn", label: "Time in", type: "datetime-local", required: true },
    { name: "lunchOut", label: "Lunch out", type: "datetime-local", validate: notBefore("lunchOut", "Lunch out", ["timeIn"]) },
    {
      name: "lunchIn",
      label: "Lunch in",
      type: "datetime-local",
      validate: (value, all) =>
        value && !all.lunchOut ? "Enter the lunch out time first." : notBefore("lunchIn", "Lunch in", ["lunchOut"])(value, all),
    },
    {
      name: "timeOut",
      label: "Time out",
      type: "datetime-local",
      hint: "Leave blank while the employee is still in.",
      validate: notBefore("timeOut", "Time out", ["lunchIn", "lunchOut", "timeIn"]),
    },
  ],
};
