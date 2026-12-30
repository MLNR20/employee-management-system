import express from "express";
import { adminRefreshCookie as cookie } from "../refreshCookie.js";

/** Thin HTTP adapter: parse the request, call a use case, shape the response. */
export const createAdminRouter = ({ authUseCases, requireAuth }) => {
  const router = express.Router();

  // Called by the login/register pages on load to seed the first administrator.
  router.get("/", async (req, res) => {
    const { created } = await authUseCases.ensureAdministratorsExist();
    res.json({ message: created ? "Newly created!" : "Ready" });
  });

  router.post("/login", async (req, res) => {
    const { accessToken, refreshToken } = await authUseCases.login(req.body);
    // The new cookie replaces this browser's old one, so close the session that one held.
    const replaced = cookie.read(req);
    if (replaced) await authUseCases.logout({ refreshToken: replaced });
    cookie.set(req, res, refreshToken);
    res.status(200).json({ message: "Login successful", token: accessToken });
  });

  router.post("/refresh", async (req, res) => {
    const { accessToken, refreshToken } = await authUseCases.refreshSession({ refreshToken: cookie.read(req) });
    cookie.set(req, res, refreshToken);
    res.status(200).json({ token: accessToken });
  });

  router.post("/logout", async (req, res) => {
    await authUseCases.logout({ refreshToken: cookie.read(req) });
    cookie.clear(req, res);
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
    cookie.clear(req, res);
    res.status(204).end();
  });

  return router;
};
