// Composition root: the only place that picks concrete implementations.
// Presentation imports use cases from here and never touches axios or storage.
import { HttpRepository } from "./infrastructure/http/HttpRepository";
import { HttpAuthRepository } from "./infrastructure/repositories/HttpAuthRepository";
import { HttpEmployeeRepository } from "./infrastructure/repositories/HttpEmployeeRepository";
import { HttpDepartmentRepository } from "./infrastructure/repositories/HttpDepartmentRepository";
import { HttpLeaveRequestRepository } from "./infrastructure/repositories/HttpLeaveRequestRepository";
import { HttpPermissionRepository } from "./infrastructure/repositories/HttpPermissionRepository";
import { HttpDocumentRepository } from "./infrastructure/repositories/HttpDocumentRepository";
import { downloadBlob } from "./infrastructure/export/download";
import { HttpOffboardingRepository } from "./infrastructure/repositories/HttpOffboardingRepository";
import { HttpAccountRepository } from "./infrastructure/repositories/HttpAccountRepository";
import { WorkShift } from "./domain/shift/WorkShift";
import { Holiday } from "./domain/holiday/Holiday";
import { HrTask } from "./domain/hrTask/HrTask";
import { HttpShiftAssignmentRepository } from "./infrastructure/repositories/HttpShiftAssignmentRepository";
import { DocumentRequirement, EmployeeDocument } from "./domain/document/Document";
import { createAuthUseCases } from "./application/auth/authUseCases";
import { createEmployeeUseCases } from "./application/employee/employeeUseCases";
import { createDepartmentUseCases } from "./application/department/departmentUseCases";
import { createCrudUseCases } from "./application/shared/crudUseCases";
import { createLeaveRequestUseCases } from "./application/leave/leaveRequestUseCases";
import { Role, RoleAssignment } from "./domain/role/Role";
import { LeaveType, LeaveBalance } from "./domain/leave/Leave";
import { AdministratorAccount } from "./domain/auth/AdministratorAccount";
import { Item } from "./domain/inventory/Item";
import { HttpDashboardRepository } from "./infrastructure/repositories/HttpDashboardRepository";
import {
  HttpEmployeePortalRepository,
  renewEmployeeAccessToken,
  getEmployeeAccessToken,
} from "./infrastructure/repositories/HttpEmployeePortalRepository";
import { AuditLog } from "./domain/audit/AuditLog";
import { EmploymentType } from "./domain/employmentType/EmploymentType";
import { Position } from "./domain/position/Position";
import { PayrollDeduction } from "./domain/payroll/PayrollDeduction";
import { TaxBracket } from "./domain/payroll/TaxBracket";
import { HttpEmergencyContactRepository } from "./infrastructure/repositories/HttpEmergencyContactRepository";
import { SalaryRate } from "./domain/salary/SalaryRate";
import { HttpBorrowingRepository } from "./infrastructure/repositories/HttpBorrowingRepository";
import { HttpAttendanceRepository } from "./infrastructure/repositories/HttpAttendanceRepository";
import { HttpPayrollRepository } from "./infrastructure/repositories/HttpPayrollRepository";
import { HttpNotificationRepository } from "./infrastructure/repositories/HttpNotificationRepository";
import { subscribeToNotifications } from "./infrastructure/realtime/notificationSocket";
import { HttpTicketRepository } from "./infrastructure/repositories/HttpTicketRepository";

export { setSessionExpiredHandler } from "./infrastructure/http/apiClient";
export { setEmployeeSessionExpiredHandler } from "./infrastructure/repositories/HttpEmployeePortalRepository";

// A plain REST resource needs no subclass: name the path and how a payload becomes an entity.
const restCrud = (resource, fromApi) => createCrudUseCases(new HttpRepository({ resource, fromApi }));

export const authUseCases = createAuthUseCases(new HttpAuthRepository());
export const employeeUseCases = createEmployeeUseCases(new HttpEmployeeRepository());
export const departmentUseCases = createDepartmentUseCases(new HttpDepartmentRepository());

const emergencyContactRepository = new HttpEmergencyContactRepository();
export const emergencyContactUseCases = {
  ...createCrudUseCases(emergencyContactRepository),
  listForEmployee: (employeeId) => emergencyContactRepository.getByEmployee(employeeId),
};
export const employmentTypeUseCases = restCrud("employment-types", EmploymentType.fromApi);
export const positionUseCases = restCrud("positions", Position.fromApi);
export const payrollDeductionUseCases = restCrud("payroll-deductions", PayrollDeduction.fromApi);
export const taxTableUseCases = restCrud("tax-table", TaxBracket.fromApi);
const attendanceRepository = new HttpAttendanceRepository();
export const attendanceUseCases = {
  ...createCrudUseCases(attendanceRepository),
  report: (params) => attendanceRepository.getReport(params),
};
// HR only: the server refuses every request to /salary-rates unless the administrator holds the permission.
export const salaryRateUseCases = restCrud("salary-rates", SalaryRate.fromApi);

export const roleUseCases = restCrud("roles", Role.fromApi);
const permissionRepository = new HttpPermissionRepository();
export const permissionUseCases = {
  catalog: () => permissionRepository.getCatalog(),
  mine: () => permissionRepository.getMine(),
};
export const roleAssignmentUseCases = restCrud("role-assignments", RoleAssignment.fromApi);

export const workShiftUseCases = restCrud("work-shifts", WorkShift.fromApi);
const shiftAssignmentRepository = new HttpShiftAssignmentRepository();
export const shiftAssignmentUseCases = {
  ...createCrudUseCases(shiftAssignmentRepository),
  hours: (id) => shiftAssignmentRepository.getHours(id),
};
export const holidayUseCases = restCrud("holidays", Holiday.fromApi);
export const hrTaskUseCases = restCrud("hr-tasks", HrTask.fromApi);
export const documentRequirementUseCases = restCrud("document-requirements", DocumentRequirement.fromApi);
export const employeeDocumentUseCases = restCrud("employee-documents", EmployeeDocument.fromApi);

const documentRepository = new HttpDocumentRepository();
export const documentChecklistUseCases = {
  checklist: (employeeId, stage) => documentRepository.getChecklist(employeeId, stage),
  verify: (documentId) => documentRepository.verify(documentId),
  reject: (documentId, remarks) => documentRepository.reject(documentId, remarks),
  upload: (documentId, file) => documentRepository.upload(documentId, file),
  removeFile: (documentId) => documentRepository.removeFile(documentId),
  download: async (file) => downloadBlob(await documentRepository.getFile(file.id), file.name),
};

const accountRepository = new HttpAccountRepository();
export const accountUseCases = {
  register: (account) => accountRepository.register(account),
  changePassword: (passwords) => accountRepository.changePassword(passwords),
  resetPassword: (administratorId, newPassword) => accountRepository.resetPassword(administratorId, newPassword),
};

const offboardingRepository = new HttpOffboardingRepository();
export const offboardingUseCases = {
  get: (employeeId) => offboardingRepository.get(employeeId),
  start: (employeeId, details) => offboardingRepository.start(employeeId, details),
  update: (employeeId, changes) => offboardingRepository.update(employeeId, changes),
  complete: (employeeId) => offboardingRepository.complete(employeeId),
  cancel: (employeeId) => offboardingRepository.cancel(employeeId),
  rehire: (employeeId) => offboardingRepository.rehire(employeeId),
};

export const leaveTypeUseCases = restCrud("leave-types", LeaveType.fromApi);
export const leaveBalanceUseCases = restCrud("leave-balances", LeaveBalance.fromApi);
export const administratorUseCases = restCrud("administrators", AdministratorAccount.fromApi);
export const inventoryUseCases = restCrud("inventory", Item.fromApi);

// The employee portal has its own sign-in and token, separate from the administrators'.
export const employeePortal = new HttpEmployeePortalRepository();
export const employeeNotifications = {
  list: (params) => employeePortal.getNotifications(params),
  unreadCount: () => employeePortal.getNotificationCount(),
  markAsRead: (id) => employeePortal.markNotificationRead(id),
  markAllAsRead: () => employeePortal.markAllNotificationsRead(),
  subscribe: (handlers) =>
    subscribeToNotifications({
      ...handlers,
      getToken: getEmployeeAccessToken,
      renewToken: renewEmployeeAccessToken,
    }),
};

const borrowingRepository = new HttpBorrowingRepository();
export const borrowingUseCases = { ledger: () => borrowingRepository.getLedger() };
const dashboardRepository = new HttpDashboardRepository();
export const dashboardUseCases = {
  overview: (period) => dashboardRepository.getOverview(period),
};
export const auditLogUseCases = restCrud("audit-logs", AuditLog.fromApi);

const payrollRepository = new HttpPayrollRepository();
export const payrollUseCases = {
  periods: () => payrollRepository.getPeriods(),
  report: (period) => payrollRepository.getReport(period),
  generate: (period) => payrollRepository.generate(period),
  finalPay: (employeeId, input) => payrollRepository.getFinalPay(employeeId, input),
};

const notificationRepository = new HttpNotificationRepository();
export const notificationUseCases = {
  listPage: (params) => notificationRepository.getPage(params),
  unreadCount: () => notificationRepository.getUnreadCount(),
  markAsRead: (id) => notificationRepository.markAsRead(id),
  markAllAsRead: () => notificationRepository.markAllAsRead(),
  subscribe: subscribeToNotifications,
};

export const leaveRequestUseCases = createLeaveRequestUseCases(new HttpLeaveRequestRepository());

const ticketRepository = new HttpTicketRepository();
// Read only: requisitions are sent and decided in the employee portal.
export const manpowerRequisitionUseCases = restCrud("manpower-requisitions", (raw) => raw);

export const ticketUseCases = {
  list: () => ticketRepository.getAll(),
  updateStatus: (id, status) => ticketRepository.updateStatus(id, status),
};
