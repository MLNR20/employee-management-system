// The employee portal session. Deliberately separate from the administrator session (tokenStorage), so one
// kind of sign-in can never be mistaken for the other.
import { createSessionStore } from "./sessionStore";

export const employeeTokenStorage = createSessionStore({ key: "employeeSession" });
