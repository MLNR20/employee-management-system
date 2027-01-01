import express from "express";
import { adminAccessCookie, adminRefreshCookie as cookie } from "../refreshCookie.js";

/** Thin HTTP adapter: parse the request, call a use case, shape the response. */
export const createAdminRouter = ({ authUseCases, requireAuth }) => {
  const router = express.Router();

  // The tokens go out in cookies only; the body says just who is signed in.
  const startSession = (req, res, { accessToken, refreshToken }) => {
    cookie.set(req, res, refreshToken);
    adminAccessCookie.set(req, res, accessToken);
    const { id, username } = authUseCases.authenticate(accessToken);
    return { id, username };
  };
  const endSession = (req, res) => {
    cookie.clear(req, res);
    adminAccessCookie.clear(req, res);
  };

  // Called by the login/register pages on load to seed the first administrator.
  router.get("/", async (req, res) => {
    const { created } = await authUseCases.ensureAdministratorsExist();
    res.json({ message: created ? "Newly created!" : "Ready" });
  });

  router.post("/login", async (req, res) => {
    const session = await authUseCases.login(req.body);
    // The new cookie replaces this browser's old one, so close the session that one held.
    const replaced = cookie.read(req);
    if (replaced) await authUseCases.logout({ refreshToken: replaced });
    res.status(200).json({ message: "Login successful", user: startSession(req, res, session) });
  });

  router.post("/refresh", async (req, res) => {
    const session = await authUseCases.refreshSession({ refreshToken: cookie.read(req) });
    res.status(200).json({ user: startSession(req, res, session) });
  });

  router.post("/logout", async (req, res) => {
    await authUseCases.logout({ refreshToken: cookie.read(req) });
    endSession(req, res);
    res.status(204).end();
  });

  // A signed-in administrator creates accounts for others; the permission policy limits who may.
  // The first account comes from the server's configuration (see ensureAdministratorsExist).
  router.post("/register", requireAuth, async (req, res) => {
    const administrator = await authUseCases.register(req.body);
    res.status(200).json(administrator);
  });

  // Changing your own password ends every session: sign in again with the new one.
  router.post("/password", requireAuth, async (req, res) => {
    await authUseCases.changePassword(req.user.id, req.body);
    endSession(req, res);
    res.status(204).end();
  });

  // The live-notification socket connects to the API's own address, where the cookies are not sent, so it
  // signs in with a ticket that is good for nothing else and only for a minute.
  router.get("/socket-ticket", requireAuth, (req, res) => {
    res.status(200).json({ ticket: authUseCases.issueSocketTicket(req.user) });
  });

  return router;
};
