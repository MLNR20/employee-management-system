/**
 * Contract for authentication and session handling.
 * Implementations throw the errors from domain/errors.js.
 */
export class AuthRepository {
  /** Signs in and stores the session. */
  async login({ username, password }) {
    throw new Error("AuthRepository.login not implemented");
  }

  /** Revokes the session on the server (best effort) and clears it locally. */
  async logout() {
    throw new Error("AuthRepository.logout not implemented");
  }

  /** Ensures the seed administrator exists on a fresh install. */
  async ensureAdministratorsExist() {
    throw new Error("AuthRepository.ensureAdministratorsExist not implemented");
  }

  /** @returns {Promise<import("./Administrator").Administrator>} */
  async getCurrentAdministrator() {
    throw new Error("AuthRepository.getCurrentAdministrator not implemented");
  }

  /** @returns {string | null} who the locally stored session belongs to; null when signed out */
  getSessionUserId() {
    throw new Error("AuthRepository.getSessionUserId not implemented");
  }

  /** Calls `listener` when the session changes elsewhere (another tab). @returns {() => void} unsubscribe */
  onSessionChange(listener) {
    throw new Error("AuthRepository.onSessionChange not implemented");
  }
}
