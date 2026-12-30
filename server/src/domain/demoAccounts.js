import { ForbiddenError } from "./errors.js";

// Accounts shared with visitors of a public demo, named in DEMO_ACCOUNTS by administrator username or
// employee email. Whoever signs in to one must not be able to lock the next visitor out.

const normalize = (name) => String(name ?? "").trim().toLowerCase();

/**
 * @param {string[]} demoAccounts
 * @param {string} account the username or email of the account changing its password
 */
export const assertPasswordMayChange = (demoAccounts, account) => {
  if (demoAccounts.map(normalize).includes(normalize(account))) {
    throw new ForbiddenError("This is a shared demo account, so its password cannot be changed.");
  }
};
