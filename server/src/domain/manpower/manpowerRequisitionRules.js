import { ValidationError } from "../errors.js";
import { ManpowerRequisitionStatus } from "./ManpowerRequisitionForm.js";

const { PENDING_HR, PENDING_MANAGEMENT, APPROVED } = ManpowerRequisitionStatus;

export const MAX_JOB_TITLE = 150;
export const MAX_TEXT = 2000;

/** The approval steps in order: the status that waits for each, and the department whose employees decide it. */
export const APPROVAL_STAGES = Object.freeze([
  { status: PENDING_HR, departmentCode: "HR", description: "HR approval", next: PENDING_MANAGEMENT },
  { status: PENDING_MANAGEMENT, departmentCode: "MGT", description: "Upper management approval", next: APPROVED },
]);

export const stageFor = (status) => APPROVAL_STAGES.find((stage) => stage.status === status) ?? null;

/** Records saved before departments had ids hold only the department's name. */
export const isInDepartment = (employee, department) =>
  employee.departmentId ? employee.departmentId === department.id : employee.department === department.name;

const text = (value, field, max) => {
  if (typeof value !== "string" || !value.trim()) throw new ValidationError(`${field} is required`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new ValidationError(`${field} must be at most ${max} characters`);
  return trimmed;
};

/** The fields a manager writes, checked. */
export const readRequisition = ({ jobTitle, description } = {}) => ({
  jobTitle: text(jobTitle, "jobTitle", MAX_JOB_TITLE),
  description: text(description, "description", MAX_TEXT),
});

/** An approver's notes, trimmed; "" when there are none. */
export const readNotes = (notes) => {
  if (notes === undefined || notes === null) return "";
  if (typeof notes !== "string" || notes.length > MAX_TEXT) {
    throw new ValidationError(`notes must be text of at most ${MAX_TEXT} characters`);
  }
  return notes.trim();
};
