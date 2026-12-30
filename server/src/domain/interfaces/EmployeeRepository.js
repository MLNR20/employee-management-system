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

  /** Stores the fingerprint of the employee's current refresh token; null ends the session. */
  async setRefreshTokenHash(id, hash) {
    throw new Error("EmployeeRepository.setRefreshTokenHash not implemented");
  }

  /** Replaces the fingerprint only while it is still `expectedHash`; false when it no longer is. */
  async rotateRefreshTokenHash(id, expectedHash, newHash) {
    throw new Error("EmployeeRepository.rotateRefreshTokenHash not implemented");
  }

  /**
   * Stores `newHash` if `previousHash` is the fingerprint replaced at or after `since` and the session is
   * still open; false otherwise.
   */
  async rotateFromPreviousHash(id, previousHash, newHash, since) {
    throw new Error("EmployeeRepository.rotateFromPreviousHash not implemented");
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
