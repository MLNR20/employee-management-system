/**
 * Contract for administrator persistence. Implementations translate their own
 * storage errors into domain errors (e.g. DuplicateAdministratorError).
 */
export class AdministratorRepository {
  /** @returns {Promise<import("../administrator/Administrator").Administrator | null>} */
  async findById(id) {
    throw new Error("AdministratorRepository.findById not implemented");
  }

  /** @returns {Promise<import("../administrator/Administrator").Administrator | null>} */
  async findByUsername(username) {
    throw new Error("AdministratorRepository.findByUsername not implemented");
  }

  /** @returns {Promise<import("../administrator/Administrator").Administrator[]>} */
  async findAll() {
    throw new Error("AdministratorRepository.findAll not implemented");
  }

  /** @returns {Promise<number>} */
  async count() {
    throw new Error("AdministratorRepository.count not implemented");
  }

  /** @param {Omit<import("../administrator/Administrator").Administrator, "id">} data */
  async create(data) {
    throw new Error("AdministratorRepository.create not implemented");
  }

  /** Replaces the password hash and revokes the refresh token, so open sessions cannot be renewed. */
  async setPasswordHash(id, passwordHash) {
    throw new Error("AdministratorRepository.setPasswordHash not implemented");
  }

  // Refresh sessions, one for each signed-in device. A session is { sessionId, hash, expiresAt }, where hash is
  // the fingerprint of its current refresh token. Changing the password removes them all.

  /** Adds a session, dropping expired ones and then the longest unused beyond `limit`. */
  async addRefreshSession(id, session, limit) {
    throw new Error("AdministratorRepository.addRefreshSession not implemented");
  }

  /** Stores `next` ({ hash, expiresAt }) only while the session's hash is `expectedHash`; false otherwise. */
  async rotateRefreshSession(id, sessionId, expectedHash, next) {
    throw new Error("AdministratorRepository.rotateRefreshSession not implemented");
  }

  /** Stores `next` if `previousHash` is what the session replaced at or after `since`; false otherwise. */
  async rotateFromPreviousRefreshSession(id, sessionId, previousHash, next, since) {
    throw new Error("AdministratorRepository.rotateFromPreviousRefreshSession not implemented");
  }

  async removeRefreshSession(id, sessionId) {
    throw new Error("AdministratorRepository.removeRefreshSession not implemented");
  }
}
