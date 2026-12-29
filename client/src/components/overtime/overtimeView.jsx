// How an overtime request reads on screen: shared by the employee's list and the manager's.
import { dayText, timeText } from "../employee/attendanceColumns";

export const hoursOf = (request) =>
  Math.round(((new Date(request.endOvertime) - new Date(request.startOvertime)) / 3600000) * 100) / 100;

export const rangeText = (request) => `${timeText(request.startOvertime)} to ${timeText(request.endOvertime)}`;

export const statusBadge = (status) => <span className={`leave-badge leave-badge-${status.toLowerCase()}`}>{status}</span>;

export const overtimeDetails = (request) => [
  ["Working day", dayText(request.requestDayOfOvertime)],
  ["Starts", new Date(request.startOvertime).toLocaleString()],
  ["Ends", new Date(request.endOvertime).toLocaleString()],
  ["Hours", hoursOf(request)],
  ["Requested on", request.dateOfRequest],
  ["Description", request.description || "None given"],
];

/** An overtime request's history: filed, then decided, with the manager's notes. `filedBy` names whose it is. */
export function overtimeHistory(request, filedBy) {
  const history = [
    {
      _id: "filed",
      status: "Pending",
      dateCreated: request.dateCreated,
      notes: filedBy ? `Filed by ${filedBy}` : "Filed",
    },
  ];
  if (request.isApproved !== "Pending") {
    const notes = (request.feedback ?? []).map((entry) => `\nNote: ${entry.notes}`).join("");
    history.push({
      _id: "decided",
      status: request.isApproved,
      dateCreated: request.dateUpdated,
      notes: `${request.isApproved} by the manager${notes}`,
    });
  }
  return history;
}

export const overtimeColumns = [
  {
    key: "day",
    header: "Date",
    accessor: (r) => r.requestDayOfOvertime,
    searchValue: (r) => `${dayText(r.requestDayOfOvertime)} ${r.requestDayOfOvertime}`,
    render: (r) => dayText(r.requestDayOfOvertime),
  },
  { key: "time", header: "Time", accessor: (r) => r.startOvertime, searchValue: rangeText, render: rangeText },
  { key: "hours", header: "Hours", accessor: hoursOf },
  { key: "isApproved", header: "Status", render: (r) => statusBadge(r.isApproved) },
];
