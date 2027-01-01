// Composition root: the only place that picks concrete implementations.
import "./infrastructure/persistence/mongo/cancellationPlugin.js"; // first: it must precede the models
import config from "./infrastructure/config/config.js";
import { MongoAdministratorRepository } from "./infrastructure/persistence/mongo/MongoAdministratorRepository.js";
import { MongoEmployeeRepository } from "./infrastructure/persistence/mongo/MongoEmployeeRepository.js";
import { MongoDepartmentRepository } from "./infrastructure/persistence/mongo/MongoDepartmentRepository.js";
import {
  MongoRoleRepository,
  MongoRoleAssignmentRepository,
} from "./infrastructure/persistence/mongo/MongoRoleRepository.js";
import { MongoInventoryRepository } from "./infrastructure/persistence/mongo/MongoInventoryRepository.js";
import { MongoAuditLogRepository } from "./infrastructure/persistence/mongo/MongoAuditLogRepository.js";
import { MongoNotificationRepository } from "./infrastructure/persistence/mongo/MongoNotificationRepository.js";
import { SocketIoNotificationPublisher } from "./infrastructure/realtime/SocketIoNotificationPublisher.js";
import { SocketIoTicketPublisher } from "./infrastructure/realtime/SocketIoTicketPublisher.js";
import { MongoLeaveTypeRepository } from "./infrastructure/persistence/mongo/MongoLeaveTypeRepository.js";
import {
  MongoLeaveBalanceRepository,
  MongoLeaveRequestRepository,
  MongoLeaveApprovalRepository,
} from "./infrastructure/persistence/mongo/MongoLeaveRepositories.js";
import { BcryptPasswordHasher } from "./infrastructure/security/BcryptPasswordHasher.js";
import { JwtTokenService } from "./infrastructure/security/JwtTokenService.js";
import { createAuthUseCases } from "./application/auth/authUseCases.js";
import { createAdministratorUseCases } from "./application/administrator/administratorUseCases.js";
import { createEmployeeUseCases } from "./application/employee/employeeUseCases.js";
import { createDepartmentUseCases } from "./application/department/departmentUseCases.js";
import { createEmploymentTypeUseCases } from "./application/employmentType/employmentTypeUseCases.js";
import { MongoEmploymentTypeRepository } from "./infrastructure/persistence/mongo/MongoEmploymentTypeRepository.js";
import {
  createRoleUseCases,
  createRoleAssignmentUseCases,
} from "./application/role/roleUseCases.js";
import { createLeaveTypeUseCases } from "./application/leave/leaveTypeUseCases.js";
import { createLeaveBalanceUseCases } from "./application/leave/leaveBalanceUseCases.js";
import { createLeaveRequestUseCases } from "./application/leave/leaveRequestUseCases.js";
import { createInventoryUseCases } from "./application/inventory/inventoryUseCases.js";
import { createBorrowingUseCases } from "./application/inventory/borrowingUseCases.js";
import { MongoBorrowingRepository } from "./infrastructure/persistence/mongo/MongoBorrowingRepository.js";
import { createDashboardUseCases } from "./application/dashboard/dashboardUseCases.js";
import { createMilestoneUseCases } from "./application/milestone/milestoneUseCases.js";
import { createEmployeeAuthUseCases } from "./application/employee/employeeAuthUseCases.js";
import { createAuditLogUseCases } from "./application/audit/auditLogUseCases.js";
import { createNotificationUseCases } from "./application/notification/notificationUseCases.js";
import { createEmergencyContactUseCases } from "./application/employee/emergencyContactUseCases.js";
import { MongoEmergencyContactRepository } from "./infrastructure/persistence/mongo/MongoEmergencyContactRepository.js";
import { createAttendanceUseCases } from "./application/attendance/attendanceUseCases.js";
import { MongoAttendanceRepository } from "./infrastructure/persistence/mongo/MongoAttendanceRepository.js";
import { runInTransaction } from "./infrastructure/persistence/mongo/runInTransaction.js";
import { createOvertimeRequestUseCases } from "./application/overtime/overtimeRequestUseCases.js";
import {
  MongoOvertimeRequestRepository,
  MongoOvertimeRequestFeedbackRepository,
} from "./infrastructure/persistence/mongo/MongoOvertimeRepositories.js";
import { createSalaryRateUseCases } from "./application/salary/salaryRateUseCases.js";
import { createPayrollUseCases } from "./application/payroll/payrollUseCases.js";
import { createPayrollPeriodUseCases } from "./application/payroll/periodUseCases.js";
import { MongoPayrollPeriodRepository } from "./infrastructure/persistence/mongo/MongoPayrollPeriodRepository.js";
import { MongoSalaryRateRepository } from "./infrastructure/persistence/mongo/MongoSalaryRateRepository.js";
import { createAuthorizationUseCases } from "./application/role/authorizationUseCases.js";
import { createAccessUseCases } from "./application/role/accessUseCases.js";
import { createJobUseCases } from "./application/job/jobUseCases.js";
import { createJobApplicationUseCases } from "./application/job/jobApplicationUseCases.js";
import { MongoJobRepository } from "./infrastructure/persistence/mongo/MongoJobRepository.js";
import { MongoJobApplicationRepository } from "./infrastructure/persistence/mongo/MongoJobApplicationRepository.js";
import { MongoPunchRepository } from "./infrastructure/persistence/mongo/MongoPunchRepository.js";
import { createHolidayUseCases } from "./application/holiday/holidayUseCases.js";
import { createHrTaskUseCases } from "./application/hrTask/hrTaskUseCases.js";
import { MongoHrTaskRepository } from "./infrastructure/persistence/mongo/MongoHrTaskRepository.js";
import { MongoHolidayRepository } from "./infrastructure/persistence/mongo/MongoHolidayRepository.js";
import { createWorkShiftUseCases } from "./application/shift/workShiftUseCases.js";
import { createShiftAssignmentUseCases } from "./application/shift/shiftAssignmentUseCases.js";
import { MongoWorkShiftRepository, MongoShiftAssignmentRepository } from "./infrastructure/persistence/mongo/MongoShiftRepositories.js";
import { createOffboardingUseCases } from "./application/employee/offboardingUseCases.js";
import { createPositionUseCases } from "./application/position/positionUseCases.js";
import { MongoPositionRepository } from "./infrastructure/persistence/mongo/MongoPositionRepository.js";
import { createPayrollDeductionUseCases } from "./application/payroll/deductionUseCases.js";
import { MongoPayrollDeductionRepository } from "./infrastructure/persistence/mongo/MongoPayrollDeductionRepository.js";
import { createTaxTableUseCases } from "./application/payroll/taxTableUseCases.js";
import { MongoTaxTableRepository } from "./infrastructure/persistence/mongo/MongoTaxTableRepository.js";
import { createPayrollGenerationService } from "./application/payroll/payrollGenerationService.js";
import { MongoPayrollRunRepository } from "./infrastructure/persistence/mongo/MongoPayrollRunRepository.js";
import { createPayrollSeed } from "./application/payroll/payrollSeedUseCase.js";
import { createDocumentRequirementUseCases, createEmployeeDocumentUseCases } from "./application/document/documentUseCases.js";
import {
  MongoDocumentFileRepository,
  MongoDocumentRequirementRepository,
  MongoEmployeeDocumentRepository,
} from "./infrastructure/persistence/mongo/MongoDocumentRepositories.js";
import { createManpowerRequisitionHistoryService } from "./application/manpower/manpowerRequisitionHistoryService.js";
import { createManpowerRequisitionUseCases } from "./application/manpower/manpowerRequisitionUseCases.js";
import {
  MongoManpowerRequisitionFormRepository,
  MongoManpowerRequisitionFormHistoryRepository,
  MongoManpowerRequisitionStepRepository,
} from "./infrastructure/persistence/mongo/MongoManpowerRequisitionRepositories.js";
import { createTicketUseCases } from "./application/ticket/ticketUseCases.js";
import { MongoTicketRepository } from "./infrastructure/persistence/mongo/MongoTicketRepository.js";

const administratorRepository = new MongoAdministratorRepository();
const employeeRepository = new MongoEmployeeRepository();
const roleRepository = new MongoRoleRepository();
const roleAssignmentRepository = new MongoRoleAssignmentRepository();
const leaveTypeRepository = new MongoLeaveTypeRepository();
const leaveBalanceRepository = new MongoLeaveBalanceRepository();
const leaveRequestRepository = new MongoLeaveRequestRepository();
const leaveApprovalRepository = new MongoLeaveApprovalRepository();
const itemRepository = new MongoInventoryRepository();
const emergencyContactRepository = new MongoEmergencyContactRepository();
const passwordHasher = new BcryptPasswordHasher();

export const authorizationUseCases = createAuthorizationUseCases({ roleAssignmentRepository, roleRepository });

export const accessUseCases = createAccessUseCases({
  administratorRepository,
  roleRepository,
  roleAssignmentRepository,
  authorizationUseCases,
  preferred: config.seedAdministrator,
});

// See the refresh use cases: covers a reload that cuts off a renewal, even while the server is waking up.
const REFRESH_REUSE_WINDOW_MS = 30 * 1000;

export const authUseCases = createAuthUseCases({
  administratorRepository,
  passwordHasher,
  accessResolver: authorizationUseCases,
  reuseWindowMs: REFRESH_REUSE_WINDOW_MS,
  demoAccounts: config.DEMO_ACCOUNTS,
  tokenService: new JwtTokenService({
    accessSecret: config.JWT_SECRET,
    refreshSecret: config.REFRESH_TOKEN_SECRET,
    accessTtl: config.ACCESS_TOKEN_TTL,
    refreshTtl: config.REFRESH_TOKEN_TTL,
  }),
  seedAdministrator: config.seedAdministrator,
  onSeeded: () => accessUseCases.ensureAccessManager(),
});

export const administratorUseCases = createAdministratorUseCases({ administratorRepository, passwordHasher });

const salaryRateRepository = new MongoSalaryRateRepository();

export const salaryRateUseCases = createSalaryRateUseCases({ salaryRateRepository, employeeRepository });

const workShiftRepository = new MongoWorkShiftRepository();
const shiftAssignmentRepository = new MongoShiftAssignmentRepository();
const utcOffsetMinutes = config.WORK_UTC_OFFSET_MINUTES;

export const workShiftUseCases = createWorkShiftUseCases({ workShiftRepository });

const attendanceRepository = new MongoAttendanceRepository();
const holidayRepository = new MongoHolidayRepository();
const overtimeRequestRepository = new MongoOvertimeRequestRepository();

export const holidayUseCases = createHolidayUseCases({ holidayRepository, attendanceRepository });

export const hrTaskUseCases = createHrTaskUseCases({ hrTaskRepository: new MongoHrTaskRepository() });

export const shiftAssignmentUseCases = createShiftAssignmentUseCases({
  shiftAssignmentRepository,
  workShiftRepository,
  employeeRepository,
  attendanceRepository,
  holidayRepository,
  utcOffsetMinutes,
});

export const attendanceUseCases = createAttendanceUseCases({
  attendanceRepository,
  employeeRepository,
  salaryRateRepository,
  shiftLookup: shiftAssignmentUseCases,
  holidayRepository,
  punchRepository: new MongoPunchRepository(),
  utcOffsetMinutes,
  runInTransaction,
  overtimeRequestRepository,
});

const payrollDeductionRepository = new MongoPayrollDeductionRepository();

export const payrollDeductionUseCases = createPayrollDeductionUseCases({ payrollDeductionRepository });

const taxTableRepository = new MongoTaxTableRepository();

export const taxTableUseCases = createTaxTableUseCases({ taxTableRepository });

export const payrollSeed = createPayrollSeed({ employeeRepository, payrollDeductionRepository, taxTableRepository });

export const payrollUseCases = createPayrollUseCases({
  employeeRepository,
  attendanceRepository,
  salaryRateRepository,
  payrollDeductionRepository,
  taxTableRepository,
  leaveBalanceRepository,
  leaveTypeRepository,
  holidayRepository,
});

export const payrollGenerationService = createPayrollGenerationService({
  payrollUseCases,
  payrollRunRepository: new MongoPayrollRunRepository(),
});

export const payrollPeriodUseCases = createPayrollPeriodUseCases({
  payrollPeriodRepository: new MongoPayrollPeriodRepository(),
  utcOffsetMinutes,
});

const documentRequirementRepository = new MongoDocumentRequirementRepository();
const employeeDocumentRepository = new MongoEmployeeDocumentRepository();
const documentFileRepository = new MongoDocumentFileRepository();
const borrowingRepository = new MongoBorrowingRepository();
const jobApplicationRepository = new MongoJobApplicationRepository();
const notificationRepository = new MongoNotificationRepository();
const ticketRepository = new MongoTicketRepository();

export const documentRequirementUseCases = createDocumentRequirementUseCases({
  documentRequirementRepository,
  employeeDocumentRepository,
});

export const employeeDocumentUseCases = createEmployeeDocumentUseCases({
  employeeDocumentRepository,
  documentRequirementRepository,
  documentFileRepository,
  fileLimits: config.DOCUMENT_FILE_LIMITS,
  employeeRepository,
  utcOffsetMinutes,
});

export const offboardingUseCases = createOffboardingUseCases({
  employeeRepository,
  employeeDocumentUseCases,
  itemRepository,
  leaveRequestRepository,
  utcOffsetMinutes,
});

const employmentTypeRepository = new MongoEmploymentTypeRepository();
const departmentRepository = new MongoDepartmentRepository();

export const employeeUseCases = createEmployeeUseCases({
  employeeRepository,
  leaveBalanceRepository,
  leaveRequestRepository,
  itemRepository,
  emergencyContactRepository,
  employmentTypeRepository,
  departmentRepository,
  attendanceRepository,
  salaryRateRepository,
  borrowingRepository,
  employeeRecords: [
    shiftAssignmentRepository,
    employeeDocumentRepository,
    documentFileRepository,
    jobApplicationRepository,
    notificationRepository,
    ticketRepository,
  ],
  passwordHasher,
});

export const employmentTypeUseCases = createEmploymentTypeUseCases({ employmentTypeRepository });

export const emergencyContactUseCases = createEmergencyContactUseCases({
  emergencyContactRepository,
  employeeRepository,
});

const positionRepository = new MongoPositionRepository();

export const departmentUseCases = createDepartmentUseCases({ departmentRepository, positionRepository, employeeRepository });

export const positionUseCases = createPositionUseCases({ positionRepository, departmentRepository });

export const roleUseCases = createRoleUseCases({ roleRepository, roleAssignmentRepository });

export const roleAssignmentUseCases = createRoleAssignmentUseCases({
  roleAssignmentRepository,
  roleRepository,
  administratorRepository,
});

export const leaveTypeUseCases = createLeaveTypeUseCases({
  leaveTypeRepository,
  leaveBalanceRepository,
  leaveRequestRepository,
});

export const leaveBalanceUseCases = createLeaveBalanceUseCases({
  leaveBalanceRepository,
  employeeRepository,
  leaveTypeRepository,
});

// index.js attaches the Socket.IO server to this once the HTTP server exists.
export const notificationPublisher = new SocketIoNotificationPublisher();
export const notificationUseCases = createNotificationUseCases({
  notificationRepository,
  notificationPublisher,
});

// index.js attaches the Socket.IO server to this too.
export const ticketPublisher = new SocketIoTicketPublisher();
export const ticketUseCases = createTicketUseCases({
  ticketRepository,
  employeeRepository,
  notificationUseCases,
  ticketPublisher,
});

export const leaveRequestUseCases = createLeaveRequestUseCases({
  leaveRequestRepository,
  leaveApprovalRepository,
  leaveBalanceRepository,
  employeeRepository,
  leaveTypeRepository,
  administratorRepository,
  notificationUseCases,
  attendanceRepository,
  salaryRateRepository,
  shiftLookup: shiftAssignmentUseCases,
  holidayRepository,
  utcOffsetMinutes,
  runInTransaction,
});

export const overtimeRequestUseCases = createOvertimeRequestUseCases({
  overtimeRequestRepository,
  overtimeRequestFeedbackRepository: new MongoOvertimeRequestFeedbackRepository(),
  employeeRepository,
  salaryRateRepository,
  shiftAssignmentRepository,
  attendanceUseCases,
  notificationUseCases,
  utcOffsetMinutes,
  runInTransaction,
});

const manpowerRequisitionHistoryService = createManpowerRequisitionHistoryService({
  historyRepository: new MongoManpowerRequisitionFormHistoryRepository(),
});

export const manpowerRequisitionUseCases = createManpowerRequisitionUseCases({
  formRepository: new MongoManpowerRequisitionFormRepository(),
  stepRepository: new MongoManpowerRequisitionStepRepository(),
  historyService: manpowerRequisitionHistoryService,
  changeListeners: [manpowerRequisitionHistoryService.onChange], // records every change
  employeeRepository,
  departmentRepository,
  notificationUseCases,
  runInTransaction,
});

export const auditLogUseCases = createAuditLogUseCases({
  auditLogRepository: new MongoAuditLogRepository(),
});

export const inventoryUseCases = createInventoryUseCases({ itemRepository, employeeRepository });

export const dashboardUseCases = createDashboardUseCases({
  employeeRepository,
  leaveRequestRepository,
  attendanceRepository,
  holidayRepository,
  utcOffsetMinutes,
});

export const milestoneUseCases = createMilestoneUseCases({ employeeRepository, utcOffsetMinutes });

export const borrowingUseCases = createBorrowingUseCases({
  itemRepository,
  borrowingRepository,
  employeeRepository,
});

const jobRepository = new MongoJobRepository();

export const jobUseCases = createJobUseCases({ jobRepository, jobApplicationRepository });

export const jobApplicationUseCases = createJobApplicationUseCases({
  jobApplicationRepository,
  jobRepository,
  employeeRepository,
});

export const employeeAuthUseCases =createEmployeeAuthUseCases({
  employeeRepository,
  passwordHasher,
  reuseWindowMs: REFRESH_REUSE_WINDOW_MS,
  demoAccounts: config.DEMO_ACCOUNTS,
  tokenService: new JwtTokenService({
    accessSecret: config.EMPLOYEE_JWT_SECRET,
    refreshSecret: config.EMPLOYEE_REFRESH_SECRET,
    accessTtl: config.EMPLOYEE_TOKEN_TTL,
    refreshTtl: config.REFRESH_TOKEN_TTL,
  }),
});
