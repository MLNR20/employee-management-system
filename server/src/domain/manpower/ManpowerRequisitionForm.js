import { Entity } from "../Entity.js";

/** A request to hire for a job. */
export class ManpowerRequisitionForm extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.jobTitle e.g. "Backend Developer"
   * @param {string} props.description what the role is and why it is needed
   * @param {string} [props.status] (default "Pending")
   * @param {boolean} [props.isPublished] (default false)
   */
  constructor({ jobTitle, description, status = "Pending", isPublished = false, ...base } = {}) {
    super(base);
    this.jobTitle = jobTitle;
    this.description = description;
    this.status = status;
    this.isPublished = isPublished;
  }
}

/** One step in a requisition's history: where it stood, who approved it and what they noted. */
export class ManpowerRequisitionFormHistory extends Entity {
  /**
   * @param {Object} props
   * @param {string} props.manpowerRequisitionFormId the form this entry belongs to
   * @param {string} [props.notes]
   * @param {string} props.status the form's status at this step
   * @param {string} [props.approvedBy] who approved it, empty when nobody has
   */
  constructor({ manpowerRequisitionFormId, notes = "", status, approvedBy = "", ...base } = {}) {
    super(base);
    this.manpowerRequisitionFormId = manpowerRequisitionFormId;
    this.notes = notes;
    this.status = status;
    this.approvedBy = approvedBy;
  }
}
