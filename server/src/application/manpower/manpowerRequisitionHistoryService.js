/** What the requisition service reports to its listeners. */
export const ManpowerRequisitionChange = Object.freeze({
  CREATED: "created",
  EDITED: "edited",
  RETURNED: "returned",
  APPROVED: "approved",
});

const { CREATED, EDITED, RETURNED, APPROVED } = ManpowerRequisitionChange;

const VERBS = { [CREATED]: "Created", [EDITED]: "Edited", [RETURNED]: "Returned", [APPROVED]: "Approved" };
const TRACKED = [
  ["jobTitle", "Job title"],
  ["description", "Description"],
  ["status", "Status"],
];

/** Each field that differs, with what it was and what it is now. */
const differences = (before, after) =>
  TRACKED.filter(([field]) => before[field] !== after[field]).map(
    ([field, label]) => `${label}: "${before[field]}" → "${after[field]}"`
  );

/**
 * Listens to every change of a manpower requisition and keeps one history entry for each.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/ManpowerRequisitionRepositories").ManpowerRequisitionFormHistoryRepository} deps.historyRepository
 */
export const createManpowerRequisitionHistoryService = ({ historyRepository }) => ({
  /**
   * @param {Object} change
   * @param {string} change.action one of ManpowerRequisitionChange
   * @param {object} change.form the requisition as it is now
   * @param {object} [change.before] as it was; absent for a new one
   * @param {{id: string, name: string}} change.actor who made the change
   * @param {string} [change.step] the approval step, e.g. "HR approval"
   * @param {string} [change.notes] what an approver wrote
   */
  async onChange({ action, form, before, actor, step, notes }) {
    const lines = [`${VERBS[action]} by ${actor.name}${step ? ` (${step})` : ""}`];
    if (notes) lines.push(`Note: ${notes}`);
    if (before) lines.push(...differences(before, form));
    return historyRepository.create({
      manpowerRequisitionFormId: form.id,
      notes: lines.join("\n"),
      status: form.status,
      approvedBy: action === APPROVED ? actor.id : "",
    });
  },

  listForForm: (formId) => historyRepository.findByFormId(formId),
});
