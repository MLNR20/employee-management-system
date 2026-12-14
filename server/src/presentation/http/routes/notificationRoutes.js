import express from "express";
import { toDto } from "./crudRouter.js";

/**
 * The navbar bell's API. Notifications are shared between administrators: reading one marks it read for all.
 * Some need a permission, and are only there for the administrators whose token carries it.
 * Routes with fixed names come before "/:id" so they are not taken for an id.
 */
export const createNotificationRouter = ({ notificationUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  const permissionsOf = (req) => req.user?.permissions ?? [];

  router.get("/", async (req, res) => {
    const { items, total, page, pageSize, totalPages } = await notificationUseCases.listNotificationsPage(
      req.query,
      permissionsOf(req)
    );
    res.status(200).json({ count: total, data: items.map(toDto), page, pageSize, totalPages });
  });

  router.get("/unread-count", async (req, res) => {
    res.status(200).json({ count: await notificationUseCases.countUnread(permissionsOf(req)) });
  });

  router.post("/", async (req, res) => {
    const { title, subtitle, body } = req.body ?? {};
    const notification = await notificationUseCases.createNotification({ title, subtitle, body });
    res.status(201).json(toDto(notification));
  });

  router.post("/read-all", async (req, res) => {
    res.status(200).json({ updated: await notificationUseCases.markAllAsRead(permissionsOf(req)) });
  });

  router.patch("/:id/read", async (req, res) => {
    res.status(200).json(toDto(await notificationUseCases.markAsRead(req.params.id, permissionsOf(req))));
  });

  return router;
};
