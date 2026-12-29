import { Repository } from "./Repository.js";

/** @extends {Repository<import("../manpower/ManpowerRequisitionForm").ManpowerRequisitionForm>} */
export class ManpowerRequisitionFormRepository extends Repository {
  async findByRequester(employeeId) {
    throw new Error("ManpowerRequisitionFormRepository.findByRequester not implemented");
  }

  async findByStatus(status) {
    throw new Error("ManpowerRequisitionFormRepository.findByStatus not implemented");
  }

  /** Applies `changes` only while the form is in status `from`; null when it no longer is. */
  async transition(id, from, changes) {
    throw new Error("ManpowerRequisitionFormRepository.transition not implemented");
  }
}

/** @extends {Repository<import("../manpower/ManpowerRequisitionForm").ManpowerRequisitionStep>} */
export class ManpowerRequisitionStepRepository extends Repository {
  /** Oldest first. */
  async findByFormId(formId) {
    throw new Error("ManpowerRequisitionStepRepository.findByFormId not implemented");
  }

  async findByApprover(employeeId) {
    throw new Error("ManpowerRequisitionStepRepository.findByApprover not implemented");
  }
}

/** @extends {Repository<import("../manpower/ManpowerRequisitionForm").ManpowerRequisitionFormHistory>} */
export class ManpowerRequisitionFormHistoryRepository extends Repository {
  /** Oldest first. */
  async findByFormId(formId) {
    throw new Error("ManpowerRequisitionFormHistoryRepository.findByFormId not implemented");
  }
}
