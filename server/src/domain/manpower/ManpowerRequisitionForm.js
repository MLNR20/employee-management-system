import { Entity } from "../Entity.js";

export const ManpowerRequisitionStatus = Object.freeze({
  PENDING_HR: "Pending HR",
  PENDING_MANAGEMENT: "Pending Upper Management",
  APPROVED: "Approved",
  RETURNED: "Returned",
});

export const ManpowerRequisitionStepStatus = Object.freeze({ APPROVED: "Approved", RETURNED: "Returned" });

/**
 * A manager asking to hire. HR approves it, then upper management. Either may return it to the manager,
 * whose edit sends it to HR again.
 */
export class ManpowerRequisitionForm extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.requestedBy employee id of the manager who asks
   * @param {string} props.jobTitle e.g. "Backend Developer"
   * @param {string} props.description what the role is and why it is needed
   * @param {string} [props.status] one of ManpowerRequisitionStatus
   * @param {boolean} [props.isPublished] (default false)
   */
  constructor({
    requestedBy,
    jobTitle,
    description,
    status = ManpowerRequisitionStatus.PENDING_HR,
    isPublished = false,
    ...base
  } = {}) {
    super(base);
    this.requestedBy = requestedBy;
    this.jobTitle = jobTitle;
    this.description = description;
    this.status = status;
    this.isPublished = isPublished;
  }
}

/** One approver's decision on a requisition. */
export class ManpowerRequisitionStep extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.formId the requisition decided on
   * @param {string} props.approverId employee id of who decided
   * @param {string} props.status one of ManpowerRequisitionStepStatus
   * @param {string} [props.notes] what the approver wrote
   * @param {string} [props.description] which step this is, e.g. "HR approval"
   */
  constructor({ formId, approverId, status, notes = "", description = "", ...base } = {}) {
    super(base);
    this.formId = formId;
    this.approverId = approverId;
    this.status = status;
    this.notes = notes;
    this.description = description;
  }
}

/** One change to a requisition: where it stood afterwards, what changed and, for an approval, who gave it. */
export class ManpowerRequisitionFormHistory extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.manpowerRequisitionFormId the form this entry belongs to
   * @param {string} [props.notes] what happened
   * @param {string} props.status the form's status after the change
   * @param {string} [props.approvedBy] employee id of the approver; empty when the change was not an approval
   */
  constructor({ manpowerRequisitionFormId, notes = "", status, approvedBy = "", ...base } = {}) {
    super(base);
    this.manpowerRequisitionFormId = manpowerRequisitionFormId;
    this.notes = notes;
    this.status = status;
    this.approvedBy = approvedBy;
  }
}
