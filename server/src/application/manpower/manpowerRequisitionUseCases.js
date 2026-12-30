import {
  ManpowerRequisitionStatus,
  ManpowerRequisitionStepStatus,
} from "../../domain/manpower/ManpowerRequisitionForm.js";
import {
  APPROVAL_STAGES,
  isInDepartment,
  readNotes,
  readRequisition,
  stageFor,
} from "../../domain/manpower/manpowerRequisitionRules.js";
import { ForbiddenError, InvalidStateError, NotFoundError, ValidationError } from "../../domain/errors.js";
import { createKeyedLock } from "../shared/keyedLock.js";
import { ManpowerRequisitionChange } from "./manpowerRequisitionHistoryService.js";

const { PENDING_HR, APPROVED, RETURNED } = ManpowerRequisitionStatus;
const fullName = (employee) => (employee ? `${employee.first_name} ${employee.last_name}`.trim() : "Former employee");
const newestFirst = (a, b) => new Date(b.dateCreated ?? 0) - new Date(a.dateCreated ?? 0);
const isActive = (employee) => Boolean(employee) && employee.isActive !== false;

/**
 * Manpower requisitions: a manager submits and edits their own; an HR employee and then an upper
 * management (Management department) employee approve them, and either may return one for changes.
 * Every change is published to `changeListeners` inside the same transaction as the change itself.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/ManpowerRequisitionRepositories").ManpowerRequisitionFormRepository} deps.formRepository
 * @param {import("../../domain/interfaces/ManpowerRequisitionRepositories").ManpowerRequisitionStepRepository} deps.stepRepository
 * @param {{listForForm: Function}} deps.historyService
 * @param {Array<(change: object) => Promise<any>>} [deps.changeListeners]
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {import("../../domain/interfaces/DepartmentRepository").DepartmentRepository} deps.departmentRepository
 * @param {{createNotification: Function}} [deps.notificationUseCases] optional: tells approvers and managers
 * @param {(work: () => Promise<any>) => Promise<any>} [deps.runInTransaction]
 */
export const createManpowerRequisitionUseCases = ({
  formRepository,
  stepRepository,
  historyService,
  changeListeners = [],
  employeeRepository,
  departmentRepository,
  notificationUseCases,
  runInTransaction = (work) => work(),
}) => {
  // Each change reads a form and then writes it: one at a time for each form.
  const oneAtATime = createKeyedLock();

  const publish = async (change) => {
    for (const listen of changeListeners) await listen(change);
  };

  const activeEmployee = async (id) => {
    const employee = await employeeRepository.findById(id);
    if (!isActive(employee)) throw new ValidationError("That employee does not exist");
    return employee;
  };

  const actorOf = (employee) => ({ id: employee.id, name: fullName(employee) });

  const requireManager = async (id) => {
    const employee = await activeEmployee(id);
    const reports = await employeeRepository.findByManagerId(id);
    if (!reports.some(isActive)) throw new ForbiddenError("Only managers can submit a manpower requisition");
    return employee;
  };

  const departmentsByCode = async () =>
    new Map((await departmentRepository.findAll()).map((department) => [department.code, department]));

  /** The approval steps this employee's department decides. */
  const stagesOf = (employee, departments) =>
    APPROVAL_STAGES.filter((stage) => {
      const department = departments.get(stage.departmentCode);
      return department && isInDepartment(employee, department);
    });

  const getOrThrow = async (id) => {
    const form = await formRepository.findById(id);
    if (!form) throw new NotFoundError("Manpower requisition not found");
    return form;
  };

  // The change is saved by now, so a failure to notify is logged and never an error.
  const notify = async (recipientIds, title, form, body) => {
    if (!notificationUseCases) return;
    try {
      for (const recipientEmployeeId of recipientIds) {
        await notificationUseCases.createNotification({ recipientEmployeeId, title, subtitle: form.jobTitle, body });
      }
    } catch (error) {
      console.error("Could not send a manpower requisition notification", error);
    }
  };

  /** Tells everyone who can decide the form's current step, other than whoever asked for it. */
  const notifyApprovers = async (form) => {
    if (!notificationUseCases) return;
    const stage = stageFor(form.status);
    const department = (await departmentsByCode()).get(stage.departmentCode);
    if (!department) return;
    const employees = await employeeRepository.findAll();
    const approvers = employees.filter(
      (employee) => isActive(employee) && employee.id !== form.requestedBy && isInDepartment(employee, department)
    );
    await notify(
      approvers.map((employee) => employee.id),
      "Manpower requisition awaiting your approval",
      form,
      `The requisition for ${form.jobTitle} is waiting for ${stage.description.toLowerCase()}.`
    );
  };

  /** Each form with its requester, decisions and history, names filled in. */
  const describe = async (forms) => {
    const departments = await departmentRepository.findAll();
    const people = new Map();
    const person = (id) => {
      if (!people.has(id)) people.set(id, employeeRepository.findById(id));
      return people.get(id);
    };
    return Promise.all(
      [...forms].sort(newestFirst).map(async (form) => {
        const requester = await person(form.requestedBy);
        const steps = await stepRepository.findByFormId(form.id);
        return {
          ...form,
          requestedByName: fullName(requester),
          departmentName: departments.find((d) => requester && isInDepartment(requester, d))?.name ?? "",
          steps: await Promise.all(
            steps.map(async (step) => ({ ...step, approverName: fullName(await person(step.approverId)) }))
          ),
          history: await historyService.listForForm(form.id),
        };
      })
    );
  };

  const describeOne = async (form) => (await describe([form]))[0];

  const decide = async (formId, approverId, decision, input = {}) =>
    oneAtATime(formId, async () => {
      const form = await getOrThrow(formId);
      const approver = await activeEmployee(approverId);
      const mine = stagesOf(approver, await departmentsByCode());
      if (mine.length === 0) throw new ForbiddenError("Only HR and upper management can decide manpower requisitions");
      const stage = stageFor(form.status);
      if (!stage) throw new InvalidStateError(`This requisition is ${form.status.toLowerCase()}; there is nothing to decide`);
      if (!mine.includes(stage)) throw new ForbiddenError(`This requisition is waiting for ${stage.description.toLowerCase()}`);
      if (form.requestedBy === approver.id) throw new ForbiddenError("You cannot decide your own requisition");

      const approving = decision === ManpowerRequisitionStepStatus.APPROVED;
      const notes = readNotes(input.notes);
      if (!approving && !notes) throw new ValidationError("Say what needs to change: notes are required to return it");

      const updated = await runInTransaction(async () => {
        const next = approving ? stage.next : RETURNED;
        const changed = await formRepository.transition(form.id, form.status, { status: next });
        if (!changed) throw new InvalidStateError("This requisition has changed. Reload and try again.");
        await stepRepository.create({
          formId: form.id,
          approverId: approver.id,
          status: decision,
          notes,
          description: stage.description,
        });
        await publish({
          action: approving ? ManpowerRequisitionChange.APPROVED : ManpowerRequisitionChange.RETURNED,
          form: changed,
          before: form,
          actor: actorOf(approver),
          step: stage.description,
          notes,
        });
        return changed;
      });

      const word = approving ? `passed ${stage.description.toLowerCase()}` : "was returned";
      await notify(
        [updated.requestedBy],
        updated.status === APPROVED ? "Manpower requisition approved" : `Manpower requisition ${approving ? "moved on" : "returned"}`,
        updated,
        `Your requisition for ${updated.jobTitle} ${updated.status === APPROVED ? "is fully approved" : word}.${
          notes ? ` Note: ${notes}` : ""
        }`
      );
      if (stageFor(updated.status)) await notifyApprovers(updated);
      return describeOne(updated);
    });

  return {
    /** Submits a requisition. Whatever else is sent, it starts unpublished and waiting for HR. */
    async create(requesterId, input = {}) {
      const manager = await requireManager(requesterId);
      const fields = readRequisition(input);
      const form = await runInTransaction(async () => {
        const created = await formRepository.create({
          ...fields,
          requestedBy: manager.id,
          status: PENDING_HR,
          isPublished: false,
        });
        await publish({ action: ManpowerRequisitionChange.CREATED, form: created, actor: actorOf(manager) });
        return created;
      });
      await notifyApprovers(form);
      return describeOne(form);
    },

    /**
     * The manager changes their own requisition, before HR has decided it or after it was returned.
     * Editing a returned one sends it to HR again, even with nothing changed.
     */
    async edit(formId, requesterId, input = {}) {
      return oneAtATime(formId, async () => {
        const form = await getOrThrow(formId);
        // Someone else's is reported as not found, so ids cannot be probed.
        if (form.requestedBy !== requesterId) throw new NotFoundError("Manpower requisition not found");
        const manager = await requireManager(requesterId);
        if (form.status !== PENDING_HR && form.status !== RETURNED) {
          throw new InvalidStateError(`This requisition is ${form.status.toLowerCase()} and can no longer be edited`);
        }
        const fields = readRequisition(input);
        const unchanged = fields.jobTitle === form.jobTitle && fields.description === form.description;
        if (unchanged && form.status === PENDING_HR) return describeOne(form);

        const updated = await runInTransaction(async () => {
          const changed = await formRepository.transition(form.id, form.status, { ...fields, status: PENDING_HR });
          if (!changed) throw new InvalidStateError("This requisition has changed. Reload and try again.");
          await publish({ action: ManpowerRequisitionChange.EDITED, form: changed, before: form, actor: actorOf(manager) });
          return changed;
        });
        if (form.status === RETURNED) await notifyApprovers(updated);
        return describeOne(updated);
      });
    },

    approve: (formId, approverId, input) => decide(formId, approverId, ManpowerRequisitionStepStatus.APPROVED, input),
    returnForRevision: (formId, approverId, input) =>
      decide(formId, approverId, ManpowerRequisitionStepStatus.RETURNED, input),

    /** Every requisition, newest first, for the administrators' view. */
    async listAll() {
      return describe(await formRepository.findAll());
    },

    /** The manager's own requisitions, newest first. */
    async listForRequester(requesterId) {
      return describe(await formRepository.findByRequester(requesterId));
    },

    /** Whether this employee's department decides any approval step. */
    async isApprover(employeeId) {
      const employee = await employeeRepository.findById(employeeId);
      return isActive(employee) && stagesOf(employee, await departmentsByCode()).length > 0;
    },

    /**
     * What an approver sees: the requisitions waiting for their department (`canDecide`) and those they
     * have already decided. Their own are never theirs to decide.
     */
    async listForApprover(employeeId) {
      const approver = await activeEmployee(employeeId);
      const mine = stagesOf(approver, await departmentsByCode());
      if (mine.length === 0) throw new ForbiddenError("Only HR and upper management can review manpower requisitions");

      const forms = new Map();
      for (const stage of mine) {
        for (const form of await formRepository.findByStatus(stage.status)) {
          if (form.requestedBy !== approver.id) forms.set(form.id, { ...form, canDecide: true });
        }
      }
      for (const step of await stepRepository.findByApprover(approver.id)) {
        if (forms.has(step.formId)) continue;
        const form = await formRepository.findById(step.formId);
        if (form) forms.set(form.id, { ...form, canDecide: false });
      }
      return describe([...forms.values()]);
    },
  };
};
