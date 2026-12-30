import {
  InvalidCredentialsError,
  InvalidTokenError,
  ValidationError,
} from "../../domain/errors.js";
import { toPublicAdministrator } from "../../domain/administrator/Administrator.js";
import { assertValidPassword, assertValidPasswordChange } from "../../domain/passwordRules.js";

const isNonEmptyString = (value) => typeof value === "string" && value.length > 0;

/**
 * @param {Object} deps
 * @param {number} [deps.reuseWindowMs] how long a just-replaced refresh token is still accepted (default: not at all)
 * @param {import("../../domain/interfaces/AdministratorRepository").AdministratorRepository} deps.administratorRepository
 * @param {import("../ports/PasswordHasher").PasswordHasher} deps.passwordHasher
 * @param {import("../ports/TokenService").TokenService} deps.tokenService
 * @param {{username?: string, password?: string, first_name?: string, last_name?: string, email?: string}} [deps.seedAdministrator]
 * @param {{accessFor: (administratorId: string) => Promise<{roles: string[], permissions: string[]}>}} [deps.accessResolver]
 *   looks up the administrator's active roles and permissions, which are put in every access token issued.
 *   Without it tokens carry no roles or permissions.
 * @param {(administrator: import("../../domain/administrator/Administrator").Administrator) => Promise<unknown>} [deps.onSeeded]
 *   called when the first administrator has just been created, to give them access
 */
const NO_ACCESS = { roles: [], permissions: [] };

export const createAuthUseCases = ({
  administratorRepository,
  passwordHasher,
  tokenService,
  seedAdministrator = {},
  accessResolver,
  onSeeded,
  reuseWindowMs = 0,
}) => ({
  async login({ username, password } = {}) {
    // Type checks stop objects like {"$ne": null} from reaching the query.
    if (!isNonEmptyString(username) || !isNonEmptyString(password)) {
      throw new InvalidCredentialsError();
    }

    const admin = await administratorRepository.findByUsername(username);
    // Deactivated administrators cannot sign in.
    const matches =
      admin && admin.isActive && (await passwordHasher.compare(password, admin.passwordHash));

    // Same error for unknown user and wrong password: no account enumeration.
    if (!matches) throw new InvalidCredentialsError();

    const refreshToken = tokenService.signRefreshToken(admin);
    await administratorRepository.setRefreshTokenHash(
      admin.id,
      tokenService.fingerprint(refreshToken)
    );

    const access = (await accessResolver?.accessFor(admin.id)) ?? NO_ACCESS;
    return { accessToken: tokenService.signAccessToken(admin, access), refreshToken };
  },

  /** Exchanges a refresh token for a new pair; the old refresh token stops working. */
  async refreshSession({ refreshToken } = {}) {
    if (!isNonEmptyString(refreshToken)) {
      throw new InvalidTokenError("Refresh token missing");
    }

    const payload = tokenService.verifyRefreshToken(refreshToken);
    const admin = await administratorRepository.findById(payload.id);
    if (!admin || !admin.isActive) throw new InvalidTokenError("Session is no longer valid");

    const newRefreshToken = tokenService.signRefreshToken(admin);
    const presented = tokenService.fingerprint(refreshToken);
    const next = tokenService.fingerprint(newRefreshToken);
    // A reload can cut off the answer that carried the new token, so the one just replaced still works briefly.
    const rotated =
      (await administratorRepository.rotateRefreshTokenHash(admin.id, presented, next)) ||
      (reuseWindowMs > 0 &&
        (await administratorRepository.rotateFromPreviousHash(admin.id, presented, next, new Date(Date.now() - reuseWindowMs))));

    if (!rotated) {
      // A token that is no longer current was presented: assume it leaked and end the session.
      await administratorRepository.setRefreshTokenHash(admin.id, null);
      throw new InvalidTokenError("Refresh token already used");
    }

    // Roles are looked up again on every renewal, so a change to them reaches a session within one access-token lifetime.
    const access = (await accessResolver?.accessFor(admin.id)) ?? NO_ACCESS;
    return {
      accessToken: tokenService.signAccessToken(admin, access),
      refreshToken: newRefreshToken,
    };
  },

  /** Revokes the session. Never fails: an unusable token has nothing left to revoke. */
  async logout({ refreshToken } = {}) {
    if (!isNonEmptyString(refreshToken)) return;

    try {
      const payload = tokenService.verifyRefreshToken(refreshToken);
      await administratorRepository.setRefreshTokenHash(payload.id, null);
    } catch (error) {
      // Invalid or expired token: nothing to revoke.
    }
  },

  async register(input = {}) {
    const { username, password, first_name, last_name, email } = input;

    if (![username, password, first_name, last_name, email].every(isNonEmptyString)) {
      throw new ValidationError(
        "Send all required fields: username, password, first name, last name, email"
      );
    }
    assertValidPassword(password);

    const admin = await administratorRepository.create({
      username,
      first_name,
      last_name,
      email,
      passwordHash: await passwordHasher.hash(password),
    });

    return toPublicAdministrator(admin);
  },

  /**
   * An administrator changes their own password, proving they know the current one. Every session
   * ends: the refresh token is revoked, and access tokens run out within their short lifetime.
   */
  async changePassword(administratorId, input = {}) {
    assertValidPasswordChange(input);
    const admin = await administratorRepository.findById(administratorId);
    if (!admin) throw new InvalidTokenError("Session is no longer valid");
    if (!(await passwordHasher.compare(input.currentPassword, admin.passwordHash))) {
      throw new InvalidCredentialsError("Your current password is incorrect.");
    }
    await administratorRepository.setPasswordHash(admin.id, await passwordHasher.hash(input.newPassword));
  },

  /** Creates the configured seed administrator on a fresh install. */
  async ensureAdministratorsExist() {
    if ((await administratorRepository.count()) > 0) return { created: false };

    const { username, password, first_name, last_name, email } = seedAdministrator;
    if (![username, password, first_name, last_name, email].every(isNonEmptyString)) {
      return { created: false };
    }

    const administrator = await administratorRepository.create({
      username,
      first_name,
      last_name,
      email,
      passwordHash: await passwordHasher.hash(password),
    });
    await onSeeded?.(administrator);
    return { created: true };
  },

  /** Validates an access token and returns who it belongs to. */
  authenticate(accessToken) {
    return tokenService.verifyAccessToken(accessToken);
  },
});
