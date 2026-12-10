import { departmentResource } from "./departments";
import { employmentTypeResource } from "./employmentTypes";
import { positionResource } from "./positions";
import { payrollDeductionResource } from "./payrollDeductions";
import { roleResource, roleAssignmentResource } from "./roles";
import { inventoryResource } from "./inventory";
import { auditLogResource } from "./audit";
import { attendanceResource } from "./attendance";
import { salaryRateResource } from "./salaryRates";
import { holidayResource } from "./holidays";
import { leaveTypeResource, leaveBalanceResource, leaveRequestResource } from "./leave";
import { workShiftResource, shiftAssignmentResource, documentRequirementResource } from "./onboarding";

// Departments and positions share one screen, like leave types and balances (see resources/leave.jsx).
departmentResource.group = positionResource.group = {
  title: "Departments & Positions",
  resources: [departmentResource, positionResource],
};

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
  auditLogResource,
  documentRequirementResource,
  workShiftResource,
  shiftAssignmentResource,
  holidayResource,
];
