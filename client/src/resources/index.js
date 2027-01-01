import { departmentResource } from "./departments";
import { employmentTypeResource } from "./employmentTypes";
import { positionResource } from "./positions";
import { payrollDeductionResource } from "./payrollDeductions";
import { taxTableResource } from "./taxTable";
import { roleResource, roleAssignmentResource } from "./roles";
import { inventoryResource } from "./inventory";
import { auditLogResource } from "./audit";
import { attendanceResource } from "./attendance";
import { salaryRateResource } from "./salaryRates";
import { holidayResource } from "./holidays";
import { hrTaskResource } from "./hrTasks";
import { leaveTypeResource, leaveBalanceResource, leaveRequestResource } from "./leave";
import { workShiftResource, shiftAssignmentResource, documentRequirementResource } from "./onboarding";

// Departments, positions and employment types share one screen, like leave types and balances (see resources/leave.jsx).
// The screen's title is two words; the sidebar link, which has little room, is one.
departmentResource.group = positionResource.group = employmentTypeResource.group = {
  title: "Organization Structure",
  label: "Structure",
  resources: [departmentResource, positionResource, employmentTypeResource],
};

// Everything about who may do what is one screen too. Permissions and Administrators are pages of their
// own rather than resources, so they are listed with just what a tab and a sidebar link need.
export const accessGroup = {
  title: "Roles & Access",
  resources: [
    roleResource,
    roleAssignmentResource,
    { key: "permissions", title: "Permissions", basePath: "/permissions", permission: "roles:view" },
    { key: "administrators", title: "Administrators", basePath: "/administrators", permission: "role-assignments:create" },
  ],
};
roleResource.group = roleAssignmentResource.group = accessGroup;

/**
 * Every resource that gets a list page, an add page and (when it has an update
 * hook) an edit page. App.js builds the routes and the sidebar builds its links from this list.
 */
export const resources = [
  departmentResource,
  positionResource,
  employmentTypeResource,
  roleResource,
  roleAssignmentResource,
  leaveRequestResource,
  leaveBalanceResource,
  leaveTypeResource,
  inventoryResource,
  attendanceResource,
  salaryRateResource,
  payrollDeductionResource,
  taxTableResource,
  auditLogResource,
  documentRequirementResource,
  workShiftResource,
  shiftAssignmentResource,
  holidayResource,
  hrTaskResource,
];
