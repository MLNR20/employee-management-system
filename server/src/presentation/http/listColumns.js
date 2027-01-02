// What each paged table can be searched and sorted on (see listPage.js). The keys are the web app's
// column keys.

const field = {};
const dateColumn = (key) => ({ value: (row) => row[key], text: (row, formats) => formats.date(row[key]) });

const TICKET_STATUS = { open: "Open", in_progress: "In progress", resolved: "Resolved", closed: "Closed" };
const ticketStatus = { value: (row) => TICKET_STATUS[row.status] ?? row.status };

export const administratorColumns = { fullName: field, username: field, email: field };

export const ticketColumns = {
  employeeName: field,
  description: field,
  status: ticketStatus,
  dateCreated: dateColumn("dateCreated"),
};

export const ledgerColumns = {
  item: field,
  serialNumber: field,
  employee: field,
  borrowedAt: dateColumn("borrowedAt"),
  returnedAt: dateColumn("returnedAt"),
  status: field,
};

export const requisitionColumns = {
  requestedByName: field,
  departmentName: field,
  jobTitle: field,
  submitted: dateColumn("dateCreated"),
  status: field,
};

/** Requisitions waiting for this approver first. */
export const decidableFirst = (a, b) => Number(Boolean(b.canDecide)) - Number(Boolean(a.canDecide));

export const payrollColumns = Object.fromEntries(
  [
    "employeeName",
    "department",
    "hourlyRate",
    "daysWorked",
    "hoursWorked",
    "lateMinutes",
    "basicPay",
    "overtimePay",
    "nightPay",
    "holidayPay",
    "grossPay",
    "totalDeductions",
    "netPay",
  ].map((key) => [key, field])
);

const timeColumn = (key) => ({
  value: (row, formats) => formats.minutesIntoDay(row[key]),
  text: (row, formats) => formats.time(row[key]),
});
const countColumn = (key, unit) => ({
  value: (row) => row[key] ?? 0,
  text: (row) => (row[key] > 0 ? `${row[key]} ${unit}` : ""),
});
const flagColumn = (key, label) => ({
  value: (row) => (row[key] ? 1 : 0),
  text: (row) => (row[key] ? label : ""),
});

export const attendanceColumns = {
  date: { value: (row) => row.date, text: (row, formats) => `${formats.day(row.date)} ${row.date}` },
  timeIn: timeColumn("timeIn"),
  lunchOut: timeColumn("lunchOut"),
  lunchIn: timeColumn("lunchIn"),
  timeOut: timeColumn("timeOut"),
  hoursWorked: { value: (row) => row.hoursWorked, text: (row) => (row.hoursWorked == null ? "Open" : `${row.hoursWorked} h`) },
  lateMinutes: countColumn("lateMinutes", "min"),
  overtimeHours: countColumn("overtimeHours", "h"),
  overbreak: countColumn("overbreak", "min"),
  nightDifferential: flagColumn("nightDifferential", "Night diff."),
  isHoliday: flagColumn("isHoliday", "Holiday"),
};

const dayOf = (value) => String(value ?? "").slice(0, 10);
const leaveDates = (row) =>
  dayOf(row.startDate) === dayOf(row.endDate) ? dayOf(row.startDate) : `${dayOf(row.startDate)} to ${dayOf(row.endDate)}`;
const leaveShared = {
  dates: { value: (row) => dayOf(row.startDate), text: leaveDates },
  days: field,
  status: field,
};
export const myLeaveColumns = { type: { value: (row) => row.leaveTypeName }, ...leaveShared };
export const teamLeaveColumns = { employeeName: field, leaveTypeName: field, ...leaveShared };
export const newestLeaveFirst = (a, b) => dayOf(b.startDate).localeCompare(dayOf(a.startDate));
export const pendingLeaveFirst = (a, b) => Number(b.status === "pending") - Number(a.status === "pending");

const hoursOf = (row) => Math.round(((new Date(row.endOvertime) - new Date(row.startOvertime)) / 3600000) * 100) / 100;
export const overtimeColumns = {
  day: {
    value: (row) => row.requestDayOfOvertime,
    text: (row, formats) => `${formats.day(row.requestDayOfOvertime)} ${row.requestDayOfOvertime}`,
  },
  time: {
    value: (row) => row.startOvertime,
    text: (row, formats) => `${formats.time(row.startOvertime)} to ${formats.time(row.endOvertime)}`,
  },
  hours: { value: hoursOf },
  isApproved: field,
};
export const teamOvertimeColumns = { employeeName: field, ...overtimeColumns };
export const pendingOvertimeFirst = (a, b) => Number(b.isApproved === "Pending") - Number(a.isApproved === "Pending");

export const myTicketColumns = {
  dateCreated: dateColumn("dateCreated"),
  description: field,
  status: ticketStatus,
};

export const plannerColumns = {
  employee: { value: (row) => row.fullName },
  currentShift: { value: (row) => row.shiftName, searchable: false },
};
