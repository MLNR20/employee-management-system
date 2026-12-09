import { createCrudUseCases } from "../shared/crudUseCases.js";
import { assertValidHoliday, pickHolidayFields } from "../../domain/holiday/holidayRules.js";

/**
 * The holiday calendar: one holiday per date.
 *
 * @param {Object} deps
 * @param {import("../../domain/holiday/HolidayRepository").HolidayRepository} deps.holidayRepository
 */
export const createHolidayUseCases = ({ holidayRepository }) => {
  const crud = createCrudUseCases({
    repository: holidayRepository,
    entityName: "Holiday",
    validate: assertValidHoliday,
    pickFields: pickHolidayFields,
  });

  return {
    listHolidays: crud.list,
    listHolidaysPage: crud.listPage,
    getHoliday: crud.get,
    addHoliday: crud.add,
    deleteHoliday: crud.remove,

    /** Fields that are left out keep their stored value. */
    async updateHoliday(id, input = {}) {
      const { date, name } = await crud.get(id);
      return crud.update(id, { date, name, ...input });
    },
  };
};
