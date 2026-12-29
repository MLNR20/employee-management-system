// How a manpower requisition reads on screen: shared by the manager's list and the approvers'.
import { statusBadge } from "../overtime/overtimeView";

export const submittedOn = (request) => new Date(request.dateCreated).toLocaleDateString();

export const requisitionDetails = (request) => [
  ["Job title", request.jobTitle],
  ["Description", request.description],
  ["Requested by", request.requestedByName],
  ["Department", request.departmentName],
  ["Submitted", submittedOn(request)],
];

export const requisitionColumns = [
  { key: "jobTitle", header: "Job title" },
  { key: "submitted", header: "Submitted", accessor: (r) => r.dateCreated, searchValue: submittedOn, render: submittedOn },
  { key: "status", header: "Status", render: (r) => statusBadge(r.status) },
];
