import express from "express";
import { createCrudRouter } from "./crudRouter.js";

/** HR's own task list: full CRUD, for administrators only. */
export const createHrTaskRouter = ({ hrTaskUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  return createCrudRouter({ router, entityName: "HR task", useCases: hrTaskUseCases });
};
