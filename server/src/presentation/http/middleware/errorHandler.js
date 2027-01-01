import {
  DepartmentInUseError,
  DuplicateDeductionError,
  DuplicateTaxBracketError,
  DuplicatePositionError,
  DuplicateAdministratorError,
  DuplicateDepartmentError,
  DuplicateEmployeeError,
  DuplicateEmploymentTypeError,
  EmploymentTypeInUseError,
  DuplicateItemError,
  DuplicateJobApplicationError,
  DuplicateShiftError,
  DuplicateDocumentRequirementError,
  DocumentRequirementInUseError,
  DuplicateEmployeeDocumentError,
  DuplicateLeaveBalanceError,
  DuplicateLeaveTypeError,
  DuplicateRoleAssignmentError,
  DuplicateRoleError,
  EmployeeInUseError,
  ForbiddenError,
  InvalidCredentialsError,
  InvalidStateError,
  JobInUseError,
  LeaveTypeInUseError,
  RoleInUseError,
  InvalidTokenError,
  NotFoundError,
  OperationCanceledError,
  TokenExpiredError,
  ValidationError,
} from "../../../domain/errors.js";
import { CancellationReason } from "../../../application/shared/cancellation.js";

// Single place where domain errors become HTTP responses. Order matters:
// TokenExpiredError is a subclass of InvalidTokenError, so it comes first.
const MAPPINGS = [
  [TokenExpiredError, () => ({ status: 401, body: { code: "TOKEN_EXPIRED" } })],
  [InvalidTokenError, () => ({ status: 401, body: { code: "TOKEN_INVALID" } })],
  [ForbiddenError, () => ({ status: 403, body: {} })],
  [ValidationError, () => ({ status: 400, body: {} })],
  [InvalidCredentialsError, () => ({ status: 400, body: {} })],
  // The client recognises a duplicate administrator by this code.
  [DuplicateAdministratorError, () => ({ status: 400, body: { code: 11000 } })],
  [DuplicateEmployeeError, () => ({ status: 409, body: {} })],
  [DuplicateDepartmentError, () => ({ status: 409, body: {} })],
  [DuplicatePositionError, () => ({ status: 409, body: {} })],
  [DepartmentInUseError, () => ({ status: 409, body: {} })],
  [DuplicateDeductionError, () => ({ status: 409, body: {} })],
  [DuplicateTaxBracketError, () => ({ status: 409, body: {} })],
  [DuplicateEmploymentTypeError, () => ({ status: 409, body: {} })],
  [EmploymentTypeInUseError, () => ({ status: 409, body: {} })],
  [DuplicateRoleError, () => ({ status: 409, body: {} })],
  [DuplicateRoleAssignmentError, () => ({ status: 409, body: {} })],
  [DuplicateLeaveTypeError, () => ({ status: 409, body: {} })],
  [DuplicateItemError, () => ({ status: 409, body: {} })],
  [DuplicateJobApplicationError, () => ({ status: 409, body: {} })],
  [JobInUseError, () => ({ status: 409, body: {} })],
  [DuplicateShiftError, () => ({ status: 409, body: {} })],
  [DuplicateDocumentRequirementError, () => ({ status: 409, body: {} })],
  [DocumentRequirementInUseError, () => ({ status: 409, body: {} })],
  [DuplicateEmployeeDocumentError, () => ({ status: 409, body: {} })],
  [RoleInUseError, () => ({ status: 409, body: {} })],
  [DuplicateLeaveBalanceError, () => ({ status: 409, body: {} })],
  [LeaveTypeInUseError, () => ({ status: 409, body: {} })],
  [EmployeeInUseError, () => ({ status: 409, body: {} })],
  [InvalidStateError, () => ({ status: 409, body: {} })],
  [NotFoundError, () => ({ status: 404, body: {} })],
  // Timed out: 503. Otherwise the client has gone and nobody reads the answer; 499 is the usual code for that.
  [
    OperationCanceledError,
    ({ reason }) =>
      reason === CancellationReason.TIMEOUT
        ? { status: 503, body: { code: "REQUEST_TIMEOUT", message: "The request took too long. Please try again." } }
        : { status: 499, body: {} },
  ],
];

// Express identifies error middleware by its four parameters.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (error, req, res, next) => {
  const match = MAPPINGS.find(([ErrorClass]) => error instanceof ErrorClass);

  if (match) {
    const { status, body } = match[1](error);
    return res.status(status).json({ message: error.message, ...body });
  }

  // Malformed JSON bodies and similar errors raised by Express itself.
  if (error.status && error.status < 500) {
    return res.status(error.status).json({ message: error.message });
  }

  console.error(error);
  return res.status(500).json({ message: "Server error" });
};
