// Refresh tokens for the employee portal, and ending long-lived sessions.
import test from "node:test";
import assert from "node:assert/strict";
import { createEmployeeAuthUseCases } from "../src/application/employee/employeeAuthUseCases.js";
import { createAuthUseCases } from "../src/application/auth/authUseCases.js";
import { JwtTokenService } from "../src/infrastructure/security/JwtTokenService.js";
import { BcryptPasswordHasher } from "../src/infrastructure/security/BcryptPasswordHasher.js";
import { InvalidTokenError } from "../src/domain/errors.js";
import { createInMemoryEmployeeRepository, InMemoryAdministratorRepository } from "./fakes.js";

const passwordHasher = new BcryptPasswordHasher(4);
const tokens = () =>
  new JwtTokenService({ accessSecret: "access", refreshSecret: "refresh", accessTtl: "15m", refreshTtl: "7d" });

const signedInEmployee = async (options) => {
  const employeeRepository = createInMemoryEmployeeRepository();
  const employee = await employeeRepository.create({ first_name: "Ann", last_name: "Lee", email: "ann@example.com" });
  await employeeRepository.setPassword(employee.id, await passwordHasher.hash("password-1"));
  const useCases = createEmployeeAuthUseCases({ employeeRepository, passwordHasher, tokenService: tokens(), ...options });
  const session = await useCases.login({ email: "ann@example.com", password: "password-1" });
  return { employeeRepository, employee, useCases, session };
};

const refused = (promise) => assert.rejects(promise, InvalidTokenError);

test("a portal session is renewed with its refresh token, which lasts 7 days", async () => {
  const { useCases, session, employee } = await signedInEmployee();
  const claims = tokens().verifyRefreshToken(session.refreshToken);
  assert.equal(claims.exp - claims.iat, 7 * 24 * 60 * 60);

  const renewed = await useCases.refreshSession({ refreshToken: session.refreshToken });
  assert.equal(useCases.authenticate(renewed.accessToken).id, employee.id);
  assert.notEqual(renewed.refreshToken, session.refreshToken);
  // A refresh token is not an access token.
  assert.throws(() => useCases.authenticate(renewed.refreshToken), InvalidTokenError);
});

test("reusing a replaced portal refresh token ends the session", async () => {
  const { useCases, session } = await signedInEmployee();
  const renewed = await useCases.refreshSession({ refreshToken: session.refreshToken });
  await refused(useCases.refreshSession({ refreshToken: session.refreshToken }));
  await refused(useCases.refreshSession({ refreshToken: renewed.refreshToken }));
});

test("within the reuse window a just-replaced token renews again, but not an older one", async () => {
  const { useCases, session } = await signedInEmployee({ reuseWindowMs: 30_000 });
  const first = await useCases.refreshSession({ refreshToken: session.refreshToken });
  // The reload never received `first`, so it sends the old cookie again.
  const again = await useCases.refreshSession({ refreshToken: session.refreshToken });
  const next = await useCases.refreshSession({ refreshToken: again.refreshToken });
  assert.notEqual(next.refreshToken, first.refreshToken);
  await refused(useCases.refreshSession({ refreshToken: session.refreshToken }));
});

test("the reuse window does not outlive signing out", async () => {
  const { useCases, session } = await signedInEmployee({ reuseWindowMs: 30_000 });
  const renewed = await useCases.refreshSession({ refreshToken: session.refreshToken });
  await useCases.logout({ refreshToken: renewed.refreshToken });
  await refused(useCases.refreshSession({ refreshToken: session.refreshToken }));
});

test("signing out, a new password and deactivation each end a portal session", async () => {
  const signedOut = await signedInEmployee();
  await signedOut.useCases.logout({ refreshToken: signedOut.session.refreshToken });
  await refused(signedOut.useCases.refreshSession({ refreshToken: signedOut.session.refreshToken }));

  const reset = await signedInEmployee();
  await reset.employeeRepository.setPassword(reset.employee.id, await passwordHasher.hash("password-2"));
  await refused(reset.useCases.refreshSession({ refreshToken: reset.session.refreshToken }));

  const left = await signedInEmployee();
  await left.employeeRepository.update(left.employee.id, { isActive: false });
  await refused(left.useCases.refreshSession({ refreshToken: left.session.refreshToken }));
});

test("a deactivated administrator cannot renew a session", async () => {
  const administratorRepository = new InMemoryAdministratorRepository();
  const admin = await administratorRepository.create({
    username: "ana",
    passwordHash: await passwordHasher.hash("password-1"),
  });
  const useCases = createAuthUseCases({ administratorRepository, passwordHasher, tokenService: tokens() });
  const session = await useCases.login({ username: "ana", password: "password-1" });
  administratorRepository.admins.get(admin.id).isActive = false;
  await refused(useCases.refreshSession({ refreshToken: session.refreshToken }));
});
