import { Repository } from "./Repository.js";

/**
 * Employee persistence contract. Everything is inherited from the generic
 * Repository; add employee-specific queries here (e.g. findByDepartment).
 * @extends {Repository<import("../employee/Employee").Employee>}
 */
export class EmployeeRepository extends Repository {
  /**
   * Stores the hash of the password an employee signs in to the employee portal with.
   * The hash lives beside the employee but is never part of the Employee entity.
   */
  async setPassword(id, passwordHash) {
    throw new Error("EmployeeRepository.setPassword not implemented");
  }

  // Refresh sessions, one for each signed-in device. A session is { sessionId, hash, expiresAt }, where hash is
  // the fingerprint of its current refresh token. Changing the password removes them all.

  /** Adds a session, dropping expired ones and then the longest unused beyond `limit`. */
  async addRefreshSession(id, session, limit) {
    throw new Error("EmployeeRepository.addRefreshSession not implemented");
  }

  /** Stores `next` ({ hash, expiresAt }) only while the session's hash is `expectedHash`; false otherwise. */
  async rotateRefreshSession(id, sessionId, expectedHash, next) {
    throw new Error("EmployeeRepository.rotateRefreshSession not implemented");
  }

  /** Stores `next` if `previousHash` is what the session replaced at or after `since`; false otherwise. */
  async rotateFromPreviousRefreshSession(id, sessionId, previousHash, next, since) {
    throw new Error("EmployeeRepository.rotateFromPreviousRefreshSession not implemented");
  }

  async removeRefreshSession(id, sessionId) {
    throw new Error("EmployeeRepository.removeRefreshSession not implemented");
  }

  /**
   * What a sign-in needs, found by email: { id, email, first_name, last_name, isActive, passwordHash },
   * where passwordHash is empty when the employee has no portal password. Null when there is no such employee.
   */
  async findCredentialsByEmail(email) {
    throw new Error("EmployeeRepository.findCredentialsByEmail not implemented");
  }

  /** @returns {Promise<import("../employee/Employee").Employee[]>} the employees who report directly to this one */
  async findByManagerId(managerId) {
    throw new Error("EmployeeRepository.findByManagerId not implemented");
  }

  /** @returns {Promise<boolean>} whether anyone reports directly to this employee */
  async existsWithManager(managerId) {
    throw new Error("EmployeeRepository.existsWithManager not implemented");
  }

  /**
   * @param {object} ids government ID numbers by field name; blank ones match nothing
   * @returns {Promise<import("../employee/Employee").Employee[]>} non-rehireable employees holding any of them
   */
  async findNonRehireableByGovernmentIds(ids) {
    throw new Error("EmployeeRepository.findNonRehireableByGovernmentIds not implemented");
  }
}
