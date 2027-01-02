import express from "express";
import { createAdminRouter } from "./routes/adminRoutes.js";
import { createEmployeeRouter } from "./routes/employeeRoutes.js";
import { createEmergencyContactRouter } from "./routes/emergencyContactRoutes.js";
import { createJobApplicationRouter, createJobRouter } from "./routes/jobRoutes.js";
import { createDepartmentRouter } from "./routes/departmentRoutes.js";
import { createEmploymentTypeRouter } from "./routes/employmentTypeRoutes.js";
import { createAttendanceRouter } from "./routes/attendanceRoutes.js";
import { createSalaryRateRouter } from "./routes/salaryRateRoutes.js";
import {
  createPayrollDeductionRouter,
  createPayrollPeriodRouter,
  createPayrollRouter,
  createTaxTableRouter,
} from "./routes/payrollRoutes.js";
import { createPositionRouter } from "./routes/positionRoutes.js";
import { createWorkShiftRouter, createShiftAssignmentRouter } from "./routes/shiftRoutes.js";
import { createHolidayRouter } from "./routes/holidayRoutes.js";
import { createHrTaskRouter } from "./routes/hrTaskRoutes.js";
import { createDocumentRequirementRouter, createEmployeeDocumentRouter } from "./routes/documentRoutes.js";
import { createOffboardingRouter } from "./routes/offboardingRoutes.js";
import { createTicketRouter } from "./routes/ticketRoutes.js";
import { createManpowerRequisitionRouter } from "./routes/manpowerRoutes.js";
import { createRequirePermission } from "./middleware/permissionMiddleware.js";
import { createPermissionPolicy } from "./middleware/permissionPolicy.js";
import {
  createAdministratorListRouter,
  createLeaveBalanceRouter,
  createLeaveRequestRouter,
  createLeaveTypeRouter,
  createRoleAssignmentRouter,
  createRoleRouter,
} from "./routes/hrRoutes.js";
import { createAuditLogRouter } from "./routes/auditLogRoutes.js";
import { createNotificationRouter } from "./routes/notificationRoutes.js";
import { createInventoryRouter } from "./routes/inventoryRoutes.js";
import { createDashboardRouter } from "./routes/dashboardRoutes.js";
import { createEmployeeAuthRouter, createEmployeePortalRouter } from "./routes/employeePortalRoutes.js";
import { createAuthMiddleware } from "./middleware/authMiddleware.js";
import { adminAccessCookie, employeeAccessCookie } from "./refreshCookie.js";
import { createAuditMiddleware } from "./middleware/auditMiddleware.js";
import { createCancellationMiddleware } from "./middleware/cancellationMiddleware.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { createCorsMiddleware } from "./middleware/corsMiddleware.js";
import { hstsMiddleware } from "./middleware/hstsMiddleware.js";
import { createApiRateLimiter, createAuthRateLimiter } from "./middleware/rateLimitMiddleware.js";

// Endpoints an attacker can hammer to guess credentials or tokens; they get the stricter limit.
const AUTH_ATTEMPT_PATHS = [
  "/admin/login",
  "/admin/register",
  "/admin/refresh",
  "/admin/password",
  "/employee-auth/login",
  "/employee-auth/refresh",
  "/employee-portal/password",
];

/** Builds the Express app from use cases. It owns no state, so tests can pass fakes. */
export const createApp = ({
  authUseCases,
  employeeUseCases,
  departmentUseCases,
  employmentTypeUseCases, // optional: without it /employment-types is not served
  roleUseCases,
  roleAssignmentUseCases,
  leaveTypeUseCases,
  leaveBalanceUseCases,
  leaveRequestUseCases,
  administratorUseCases,
  inventoryUseCases,
  dashboardUseCases,
  borrowingUseCases, // used by the employee portal
  employeeAuthUseCases, // optional: without it the employee portal is not served
  auditLogUseCases, // optional: without it nothing is recorded and /audit-logs is not served
  notificationUseCases, // optional: without it /notifications is not served
  emergencyContactUseCases, // optional: without it /emergency-contacts is not served
  attendanceUseCases, // optional: without it /attendance is not served
  salaryRateUseCases, // optional, with authorizationUseCases: without both /salary-rates is not served
  payrollUseCases, // optional, with authorizationUseCases: without both /payroll is not served
  payrollGenerationService, // optional: without it /payroll only previews and /payroll/generate is not served
  taxTableUseCases, // optional, with authorizationUseCases: without both /tax-table is not served
  payrollPeriodUseCases, // optional, with authorizationUseCases: without both /payroll-periods is not served
  authorizationUseCases, // optional only for tests: without it administrators' permissions are not enforced
  workShiftUseCases, // optional: without it /work-shifts is not served
  shiftAssignmentUseCases, // optional: without it /shift-assignments is not served
  holidayUseCases, // optional: without it /holidays is not served
  hrTaskUseCases, // optional: without it /hr-tasks is not served
  documentRequirementUseCases, // optional: without it /document-requirements is not served
  employeeDocumentUseCases, // optional: without it /employee-documents is not served
  offboardingUseCases, // optional: without it /offboarding is not served
  positionUseCases, // optional: without it /positions is not served
  payrollDeductionUseCases, // optional, with authorizationUseCases: without both /payroll-deductions is not served
  jobUseCases, // optional: without it /jobs is not served
  jobApplicationUseCases, // optional, with jobUseCases: without both /job-applications and the portal job routes are not served
  ticketUseCases, // optional: without it /tickets and the portal ticket routes are not served
  overtimeRequestUseCases, // optional: without it the portal overtime routes are not served
  manpowerRequisitionUseCases, // optional: without it /manpower-requisitions and the portal requisition routes are not served
  getHealth = () => ({}), // optional: extra fields for GET /health, e.g. the database state
  corsOrigins = [], // origins browsers may call from; empty allows any (see middleware/corsMiddleware.js)
  rateLimits, // optional: { api, auth, trustProxy }; without it nothing is limited (see middleware/rateLimitMiddleware.js)
  requestTimeoutMs = 0, // cancels the request's token after this long; 0 sets no limit (see middleware/cancellationMiddleware.js)
}) => {
  const app = express();
  const requireAuth = createAuthMiddleware(authUseCases, adminAccessCookie);
  // Behind a reverse proxy (Render) the client's address is in X-Forwarded-For; the limiters need it.
  if (rateLimits?.trustProxy) app.set("trust proxy", rateLimits.trustProxy);

  app.use(hstsMiddleware); // first, so every response carries it

  // Liveness ping for Render and uptime monitors. Always 200 while the process is up: it must not depend
  // on MongoDB, or a slow database would make the platform restart a healthy server.
  app.get("/health", (req, res) => {
    res.json({ status: "ok", uptime: Math.round(process.uptime()), ...getHealth() });
  });

  // After CORS so a 429 still carries the CORS headers and the browser can show its message; before the body
  // parser so a flood is turned away without parsing anything.
  app.use(createCorsMiddleware(corsOrigins));
  if (rateLimits?.api) app.use(createApiRateLimiter(rateLimits.api));
  if (rateLimits?.auth) {
    const authLimiter = createAuthRateLimiter(rateLimits.auth);
    for (const path of AUTH_ATTEMPT_PATHS) app.post(path, authLimiter);
  }
  app.use(express.json());
  app.use(createCancellationMiddleware({ timeoutMs: requestTimeoutMs }));
  if (auditLogUseCases) app.use(createAuditMiddleware(auditLogUseCases));

  // Role permissions, checked before any administrator route (see middleware/permissionPolicy.js).
  if (authorizationUseCases) {
    const requirePermission = createRequirePermission(authorizationUseCases);
    app.use(createPermissionPolicy({ requireAuth, requirePermission }));
  }

  app.use("/admin", createAdminRouter({ authUseCases, requireAuth }));
  app.use(
    "/employees",
    createEmployeeRouter({
      employeeUseCases,
      leaveBalanceUseCases,
      leaveRequestUseCases,
      emergencyContactUseCases,
      requireAuth,
    })
  );
  if (emergencyContactUseCases) {
    app.use("/emergency-contacts", createEmergencyContactRouter({ emergencyContactUseCases, requireAuth }));
  }
  if (attendanceUseCases) {
    // Hourly rates are HR-only; without the authorization use cases nobody gets to see them.
    const canViewRates = authorizationUseCases
      ? (req) => authorizationUseCases.hasPermission(req.user?.id, "salary-rates:view")
      : undefined;
    app.use("/attendance", createAttendanceRouter({ attendanceUseCases, requireAuth, canViewRates }));
  }
  if (workShiftUseCases) app.use("/work-shifts", createWorkShiftRouter({ workShiftUseCases, requireAuth }));
  if (shiftAssignmentUseCases) {
    const requirePermission = authorizationUseCases ? createRequirePermission(authorizationUseCases) : undefined;
    app.use(
      "/shift-assignments",
      createShiftAssignmentRouter({ shiftAssignmentUseCases, requireAuth, employeeUseCases, workShiftUseCases, requirePermission })
    );
  }
  if (holidayUseCases) app.use("/holidays", createHolidayRouter({ holidayUseCases, requireAuth }));
  if (hrTaskUseCases) app.use("/hr-tasks", createHrTaskRouter({ hrTaskUseCases, requireAuth }));
  if (documentRequirementUseCases) {
    app.use("/document-requirements", createDocumentRequirementRouter({ documentRequirementUseCases, requireAuth }));
  }
  if (employeeDocumentUseCases) {
    app.use("/employee-documents", createEmployeeDocumentRouter({ employeeDocumentUseCases, requireAuth }));
  }
  if (offboardingUseCases) app.use("/offboarding", createOffboardingRouter({ offboardingUseCases, requireAuth }));
  if (positionUseCases) app.use("/positions", createPositionRouter({ positionUseCases, requireAuth }));
  // HR only: like salary rates, never served without the permission checks.
  if (payrollDeductionUseCases && authorizationUseCases) {
    app.use("/payroll-deductions", createPayrollDeductionRouter({ payrollDeductionUseCases, requireAuth }));
  }
  if (taxTableUseCases && authorizationUseCases) {
    app.use("/tax-table", createTaxTableRouter({ taxTableUseCases, requireAuth }));
  }
  if (payrollPeriodUseCases && authorizationUseCases) {
    app.use("/payroll-periods", createPayrollPeriodRouter({ payrollPeriodUseCases, requireAuth }));
  }
  if (salaryRateUseCases && authorizationUseCases) {
    const requirePermission = createRequirePermission(authorizationUseCases);
    app.use("/salary-rates", createSalaryRateRouter({ salaryRateUseCases, requireAuth, requirePermission }));
  }
  if (payrollUseCases && authorizationUseCases) {
    const requirePermission = createRequirePermission(authorizationUseCases);
    app.use("/payroll", createPayrollRouter({ payrollUseCases, payrollGenerationService, requireAuth, requirePermission }));
  }
  app.use("/departments", createDepartmentRouter({ departmentUseCases, requireAuth }));
  if (employmentTypeUseCases) {
    app.use("/employment-types", createEmploymentTypeRouter({ employmentTypeUseCases, requireAuth }));
  }
  app.use("/roles", createRoleRouter({ roleUseCases, requireAuth, authorizationUseCases }));
  app.use("/role-assignments", createRoleAssignmentRouter({ roleAssignmentUseCases, requireAuth }));
  app.use("/leave-types", createLeaveTypeRouter({ leaveTypeUseCases, requireAuth }));
  app.use("/leave-balances", createLeaveBalanceRouter({ leaveBalanceUseCases, requireAuth }));
  app.use("/leave-requests", createLeaveRequestRouter({ leaveRequestUseCases, requireAuth }));
  app.use("/administrators", createAdministratorListRouter({ administratorUseCases, requireAuth }));
  if (employeeAuthUseCases) {
    const requireEmployeeAuth = createAuthMiddleware(employeeAuthUseCases, employeeAccessCookie);
    app.use("/employee-auth", createEmployeeAuthRouter({ employeeAuthUseCases }));
    app.use(
      "/employee-portal",
      createEmployeePortalRouter({
        employeeAuthUseCases,
        employeeUseCases,
        jobUseCases,
        jobApplicationUseCases,
        leaveTypeUseCases,
        leaveBalanceUseCases,
        leaveRequestUseCases,
        notificationUseCases,
        borrowingUseCases,
        attendanceUseCases,
        ticketUseCases,
        overtimeRequestUseCases,
        manpowerRequisitionUseCases,
        requireEmployeeAuth,
      })
    );
  }
  const seesEmployees = authorizationUseCases
    ? (req) => authorizationUseCases.hasPermission(req.user?.id, "employees:view")
    : undefined;
  app.use(
    "/inventory",
    createInventoryRouter({ inventoryUseCases, borrowingUseCases, requireAuth, employeeUseCases, canViewEmployees: seesEmployees })
  );
  if (jobUseCases) app.use("/jobs", createJobRouter({ jobUseCases, requireAuth }));
  if (jobUseCases && jobApplicationUseCases) {
    app.use("/job-applications", createJobApplicationRouter({ jobApplicationUseCases, requireAuth }));
  }
  if (ticketUseCases) app.use("/tickets", createTicketRouter({ ticketUseCases, requireAuth }));
  if (manpowerRequisitionUseCases) {
    app.use("/manpower-requisitions", createManpowerRequisitionRouter({ manpowerRequisitionUseCases, requireAuth }));
  }
  app.use("/dashboard", createDashboardRouter({ dashboardUseCases, requireAuth }));
  if (auditLogUseCases) app.use("/audit-logs", createAuditLogRouter({ auditLogUseCases, requireAuth }));
  if (notificationUseCases) app.use("/notifications", createNotificationRouter({ notificationUseCases, requireAuth }));

  app.use(errorHandler);

  return app;
};
