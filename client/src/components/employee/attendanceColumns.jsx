// The columns of the employee's attendance history (a read-only DataTable). Each says what it sorts on
// (`accessor`), what the search box matches (`searchValue`) and what the cell shows (`render`).

export const timeText = (value) =>
  value ? new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";

export const dayText = (value) =>
  new Date(`${value}T00:00:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

/** Times sort by the time of day, so "who came in latest" reads off the column. Missing ones go last. */
const minutesIntoDay = (value) => {
  if (!value) return undefined;
  const date = new Date(value);
  return date.getHours() * 60 + date.getMinutes();
};

const cell = (content) => <span style={{ whiteSpace: "nowrap" }}>{content}</span>;

const timeColumn = (key, header) => ({
  key,
  header,
  accessor: (record) => minutesIntoDay(record[key]),
  searchValue: (record) => (record[key] ? timeText(record[key]) : undefined),
  render: (record) => cell(timeText(record[key])),
});

const hoursText = (record) => (record.hoursWorked == null ? "Open" : `${record.hoursWorked} h`);
const lateText = (record) => (record.lateMinutes > 0 ? `${record.lateMinutes} min` : "—");

/** A whole-number column that shows a dash for none. */
const countColumn = (key, header, unit) => ({
  key,
  header,
  accessor: (record) => record[key] ?? 0,
  searchValue: (record) => (record[key] > 0 ? `${record[key]} ${unit}` : undefined),
  render: (record) => cell(record[key] > 0 ? `${record[key]} ${unit}` : "—"),
});

/** A yes-or-no column. */
const flagColumn = (key, header) => ({
  key,
  header,
  accessor: (record) => (record[key] ? 1 : 0),
  searchValue: (record) => (record[key] ? header : undefined),
  render: (record) => cell(record[key] ? "Yes" : "—"),
});

export const attendanceColumns = [
  {
    key: "date",
    header: "Date",
    accessor: (record) => record.date, // "YYYY-MM-DD" sorts as a date
    searchValue: (record) => `${dayText(record.date)} ${record.date}`,
    render: (record) => cell(<span className="font-semibold text-gray-900">{dayText(record.date)}</span>),
  },
  timeColumn("timeIn", "Time in"),
  timeColumn("lunchOut", "Lunch out"),
  timeColumn("lunchIn", "Lunch in"),
  timeColumn("timeOut", "Time out"),
  {
    key: "hoursWorked",
    header: "Hours",
    accessor: (record) => record.hoursWorked ?? undefined,
    searchValue: hoursText,
    render: (record) =>
      cell(record.hoursWorked == null ? <span className="leave-badge leave-badge-pending">Open</span> : hoursText(record)),
  },
  {
    key: "lateMinutes",
    header: "Late",
    accessor: (record) => record.lateMinutes ?? 0,
    searchValue: (record) => (record.lateMinutes > 0 ? lateText(record) : undefined),
    render: (record) => cell(lateText(record)),
  },
  countColumn("overtimeHours", "Overtime", "h"),
  countColumn("overbreak", "Overbreak", "min"),
  flagColumn("nightDifferential", "Night diff."),
  flagColumn("isHoliday", "Holiday"),
];
