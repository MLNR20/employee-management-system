// The administrator session.
import { createSessionStore } from "./sessionStore";

export const tokenStorage = createSessionStore({ key: "adminSession" });
