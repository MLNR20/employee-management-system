import express from "express";
import { toDto } from "./crudRouter.js";
import { pageable } from "../listPage.js";
import { ticketColumns } from "../listColumns.js";

/**
 * Tickets as HR sees them. They are sent by employees through the employee portal, so here they can
 * only be read, and moved to a new status with PUT /:id/status.
 */
export const createTicketRouter = ({ ticketUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  router.get("/", pageable(ticketColumns), async (req, res) => {
    const tickets = await ticketUseCases.listTickets();
    res.status(200).json({ count: tickets.length, data: tickets.map(toDto) });
  });

  router.put("/:id/status", async (req, res) => {
    const ticket = await ticketUseCases.updateStatus(req.params.id, req.body?.status);
    res.status(200).json(toDto(ticket));
  });

  return router;
};
