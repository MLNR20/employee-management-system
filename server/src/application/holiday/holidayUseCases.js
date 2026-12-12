import { createCrudUseCases } from "../shared/crudUseCases.js";
import { assertValidHoliday, pickHolidayFields } from "../../domain/holiday/holidayRules.js";

/**
 * The holiday calendar: one holiday per date. Attendance records on a date in the calendar are marked as
 * holidays, so changing the calendar updates them.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/HolidayRepository").HolidayRepository} deps.holidayRepository
 * @param {{setHoliday: (date: string, isHoliday: boolean) => Promise<void>}} [deps.attendanceRepository]
 *   without it attendance is left alone
 */
export const createHolidayUseCases = ({ holidayRepository, attendanceRepository }) => {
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
    async addHoliday(input) {
      const holiday = await crud.add(input);
      await attendanceRepository?.setHoliday(holiday.date, true);
      return holiday;
    },

    async deleteHoliday(id) {
      const { date } = await crud.get(id);
      await crud.remove(id);
      await attendanceRepository?.setHoliday(date, false);
    },

    /** Fields that are left out keep their stored value. */
    async updateHoliday(id, input = {}) {
      const { date, name, type } = await crud.get(id);
      const holiday = await crud.update(id, { date, name, type, ...input });
      if (holiday.date !== date) await attendanceRepository?.setHoliday(date, false);
      await attendanceRepository?.setHoliday(holiday.date, true);
      return holiday;
    },

    /** Marks the records of every holiday, including ones written before the holiday or this flag. */
    async markAttendance() {
      for (const { date } of await holidayRepository.findAll()) await attendanceRepository?.setHoliday(date, true);
    },
  };
};
