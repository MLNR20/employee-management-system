// The refresh sessions of an account: one for each device signed in, so they renew and end on their own.
// Used by both sign-in systems.
import { InvalidTokenError } from "../../domain/errors.js";

/** Past this many devices, the one unused the longest is signed out. */
export const MAX_SESSIONS = 10;

/**
 * @param {Object} deps
 * @param {Object} deps.repository an account repository with the four *RefreshSession methods
 * @param {import("../ports/TokenService").TokenService} deps.tokenService
 * @param {number} [deps.reuseWindowMs] how long a just-replaced refresh token is still accepted (default: not at all)
 */
export const createRefreshSessions = ({ repository, tokenService, reuseWindowMs = 0 }) => {
  const issue = (account, sessionId) => {
    const token = tokenService.signRefreshToken(account, sessionId);
    // Only the fingerprint is stored.
    return { token, stored: { hash: tokenService.fingerprint(token), expiresAt: tokenService.expiryOf(token) } };
  };

  return {
    /** Signs a new device in and returns its refresh token. */
    async start(account) {
      const sessionId = globalThis.crypto.randomUUID();
      const { token, stored } = issue(account, sessionId);
      await repository.addRefreshSession(account.id, { sessionId, ...stored }, MAX_SESSIONS);
      return token;
    },

    /**
     * Replaces a device's refresh token.
     * @param {string} presented the token sent, already verified
     * @param {string} sessionId the session it says it belongs to
     */
    async renew(account, presented, sessionId) {
      if (!sessionId) throw new InvalidTokenError("Session is no longer valid");

      const { token, stored } = issue(account, sessionId);
      const used = tokenService.fingerprint(presented);
      // A reload can cut off the answer that carried the new token, so the one just replaced still works briefly.
      const renewed =
        (await repository.rotateRefreshSession(account.id, sessionId, used, stored)) ||
        (reuseWindowMs > 0 &&
          (await repository.rotateFromPreviousRefreshSession(
            account.id,
            sessionId,
            used,
            stored,
            new Date(Date.now() - reuseWindowMs)
          )));

      if (!renewed) {
        // A token that is no longer current was presented: assume it leaked and end that device's session.
        await repository.removeRefreshSession(account.id, sessionId);
        throw new InvalidTokenError("Refresh token already used");
      }
      return token;
    },

    /** Signs out the device this token belongs to. Never fails: an unusable token has nothing to revoke. */
    async end(refreshToken) {
      try {
        const { id, sid } = tokenService.verifyRefreshToken(refreshToken);
        if (sid) await repository.removeRefreshSession(id, sid);
      } catch {
        // Invalid or expired token.
      }
    },
  };
};
