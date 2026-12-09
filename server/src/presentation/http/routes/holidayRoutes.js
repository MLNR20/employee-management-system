import express from "express";
import { createCrudRouter } from "./crudRouter.js";

/** The holiday calendar: full CRUD. */
export const createHolidayRouter = ({ holidayUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  return createCrudRouter({
    router,
    entityName: "Holiday",
    useCases: {
      list: holidayUseCases.listHolidays,
      listPage: holidayUseCases.listHolidaysPage,
      get: holidayUseCases.getHoliday,
      add: holidayUseCases.addHoliday,
      update: holidayUseCases.updateHoliday,
      remove: holidayUseCases.deleteHoliday,
    },
  });
};
