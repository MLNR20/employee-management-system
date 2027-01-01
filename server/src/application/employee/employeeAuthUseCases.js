import { InvalidCredentialsError, InvalidTokenError } from "../../domain/errors.js";
import { assertValidPasswordChange } from "../../domain/passwordRules.js";
import { assertPasswordMayChange } from "../../domain/demoAccounts.js";
import { createRefreshSessions } from "../shared/refreshSessions.js";

const isNonEmptyString = (value) => typeof value === "string" && value.trim() !== "";

/**
 * Signing in to the employee portal. Employees use their email and the portal password an
 * administrator set. Their tokens are signed with their own secret, so an employee token can
 * never open an administrator route (or the other way round).
 *
 * @param {Object} deps
 * @param {number} [deps.reuseWindowMs] how long a just-replaced refresh token is still accepted (default: not at all)
 * @param {string[]} [deps.demoAccounts] emails that may not change their own password (see domain/demoAccounts.js)
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {import("../ports/PasswordHasher").PasswordHasher} deps.passwordHasher
 * @param {import("../ports/TokenService").TokenService} deps.tokenService a service using the employee secrets
 */
const accessTokenFor = (tokenService, employee) =>
  tokenService.signAccessToken({
    id: employee.id,
    username: employee.email,
    first_name: employee.first_name,
    last_name: employee.last_name,
  });

export const createEmployeeAuthUseCases = ({
  employeeRepository,
  passwordHasher,
  tokenService,
  reuseWindowMs = 0,
  demoAccounts = [],
}) => {
  const sessions = createRefreshSessions({ repository: employeeRepository, tokenService, reuseWindowMs });
  return {
    async login({ email, password } = {}) {
      // Type checks stop objects like {"$ne": null} from reaching the query.
      if (!isNonEmptyString(email) || !isNonEmptyString(password)) throw new InvalidCredentialsError();

      const employee = await employeeRepository.findCredentialsByEmail(email);
      // No portal password, or an inactive employee, cannot sign in.
      const matches =
        employee &&
        employee.isActive &&
        employee.passwordHash &&
        (await passwordHasher.compare(password, employee.passwordHash));

      // Same error for unknown email, no password set and wrong password: no account enumeration.
      if (!matches) throw new InvalidCredentialsError("Incorrect email or password.");

      const refreshToken = await sessions.start(employee);
      return { accessToken: accessTokenFor(tokenService, employee), refreshToken };
    },

    /** Exchanges a refresh token for a new pair; the old refresh token stops working. */
    async refreshSession({ refreshToken } = {}) {
      if (!isNonEmptyString(refreshToken)) throw new InvalidTokenError("Refresh token missing");

      const payload = tokenService.verifyRefreshToken(refreshToken);
      const employee = await employeeRepository.findById(payload.id);
      if (!employee || employee.isActive === false) throw new InvalidTokenError("Session is no longer valid");

      const newRefreshToken = await sessions.renew(employee, refreshToken, payload.sid);
      return { accessToken: accessTokenFor(tokenService, employee), refreshToken: newRefreshToken };
    },

    /** Signs this device out; the employee stays signed in elsewhere. */
    async logout({ refreshToken } = {}) {
      if (isNonEmptyString(refreshToken)) await sessions.end(refreshToken);
    },

    /**
     * An employee changes their own portal password, proving they know the current one. Storing it
     * revokes every device's refresh token; an access token issued earlier keeps working until it expires.
     */
    async changePassword(employeeId, input = {}) {
      assertValidPasswordChange(input);
      const employee = await employeeRepository.findById(employeeId);
      const credentials = employee && (await employeeRepository.findCredentialsByEmail(employee.email));
      if (!credentials) throw new InvalidTokenError("This account is no longer active");
      assertPasswordMayChange(demoAccounts, employee.email);

      const matches =
        credentials.passwordHash && (await passwordHasher.compare(input.currentPassword, credentials.passwordHash));
      if (!matches) throw new InvalidCredentialsError("Your current password is incorrect.");

      await employeeRepository.setPassword(employeeId, await passwordHasher.hash(input.newPassword));
    },

    /** Verifies an employee access token; throws the same errors as administrator tokens. */
    authenticate(accessToken) {
      return tokenService.verifyAccessToken(accessToken);
    },

    /** A ticket that signs this user's live-notification socket in. `claims` come from `authenticate`. */
    issueSocketTicket(claims) {
      return tokenService.signSocketTicket(claims);
    },

    authenticateTicket(ticket) {
      return tokenService.verifySocketTicket(ticket);
    },
  };
};
