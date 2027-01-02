import express from "express";
import { pageable } from "../listPage.js";
import { requisitionColumns } from "../listColumns.js";

export const requisitionDto = ({ id, steps, history, ...form }) => ({
  _id: id,
  ...form,
  steps: steps.map(({ id: stepId, ...step }) => ({ _id: stepId, ...step })),
  history: history.map((entry) => ({
    _id: entry.id,
    status: entry.status,
    notes: entry.notes,
    approvedBy: entry.approvedBy,
    dateCreated: entry.dateCreated,
  })),
});

export const requisitionList = (items) => ({ count: items.length, data: items.map(requisitionDto) });

/**
 * Manpower requisitions as administrators see them: read only. Managers send them, and HR and upper
 * management decide them, in the employee portal.
 */
export const createManpowerRequisitionRouter = ({ manpowerRequisitionUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  router.get("/", pageable(requisitionColumns), async (req, res) => {
    res.status(200).json(requisitionList(await manpowerRequisitionUseCases.listAll()));
  });

  return router;
};
