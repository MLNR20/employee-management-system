import { ValidationError } from "../errors.js";
import { isMissing, pickFields } from "../pickFields.js";
import { isDay } from "../isDay.js";
import { GOVERNMENT_ID_FIELDS, assertValidGovernmentIds, normalizeGovernmentId } from "./governmentIds.js";

const REQUIRED = ["first_name", "last_name", "email", "position", "departmentId", "salary"];
export const EMPLOYMENT_CODE_MAX = 30;
const ALLOWED = [...REQUIRED, ...GOVERNMENT_ID_FIELDS, "employmentCode", "birthDate", "managerId", "employmentTypeId", "isActive"]; // portalPassword is deliberately not stored as sent

export const PORTAL_PASSWORD_MIN = 8;
export const PORTAL_PASSWORD_MAX = 72; // bcrypt ignores everything past 72 bytes

/** Throws ValidationError unless every required employee field is present. */
export function assertValidEmployee(input) {
  if (REQUIRED.some((field) => isMissing(input[field]))) {
    throw new ValidationError(
      "Send all required fields: first name, last name, email, position, department, salary"
    );
  }
  if (typeof input.departmentId !== "string") throw new ValidationError("departmentId must be the id of a department");
  assertValidGovernmentIds(input);
  if (!isMissing(input.employmentCode)) {
    if (typeof input.employmentCode !== "string" || input.employmentCode.trim().length > EMPLOYMENT_CODE_MAX) {
      throw new ValidationError(`Employment code must be text of at most ${EMPLOYMENT_CODE_MAX} characters`);
    }
  }
  if (!isMissing(input.birthDate)) {
    const today = new Date().toISOString().slice(0, 10);
    if (!isDay(input.birthDate) || input.birthDate < "1900-01-01" || input.birthDate > today) {
      throw new ValidationError("birthDate must be a past date (YYYY-MM-DD)");
    }
  }
  if (!isMissing(input.managerId) && typeof input.managerId !== "string") {
    throw new ValidationError("managerId must be the id of another employee");
  }
  if (!isMissing(input.employmentTypeId) && typeof input.employmentTypeId !== "string") {
    throw new ValidationError("employmentTypeId must be the id of an employment type");
  }
  // Checked strictly: the database would also read "no" or 0 as false and slip past the offboarding rule.
  if (input.isActive !== undefined && ![true, false, "true", "false"].includes(input.isActive)) {
    throw new ValidationError("isActive must be true or false");
  }
  assertValidPortalPassword(input.portalPassword);
}

/** A portal password is optional; when one is sent it must be text of a sensible length. */
export function assertValidPortalPassword(password) {
    if (isMissing(password)) return;
    if (
      typeof password !== "string" ||
      password.length < PORTAL_PASSWORD_MIN ||
      password.length > PORTAL_PASSWORD_MAX
    ) {
      throw new ValidationError(
        `Portal password must be ${PORTAL_PASSWORD_MIN} to ${PORTAL_PASSWORD_MAX} characters`
      );
    }
}

/** Whitelists the writable fields and stores government ID numbers as digits only. */
export const pickEmployeeFields = (input) => {
  const picked = pickFields(input, ALLOWED);
  for (const field of GOVERNMENT_ID_FIELDS) {
    if (field in picked) picked[field] = normalizeGovernmentId(picked[field]);
  }
  // Likewise a blank birth date clears it.
  if ("birthDate" in picked && isMissing(picked.birthDate)) picked.birthDate = "";
  // A blank manager means "no manager": store null so it can be cleared.
  if ("managerId" in picked && isMissing(picked.managerId)) picked.managerId = null;
  // Likewise a blank employment type clears it.
  if ("employmentTypeId" in picked && isMissing(picked.employmentTypeId)) picked.employmentTypeId = null;
  return picked;
};
