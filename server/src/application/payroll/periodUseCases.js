import { localDay } from "../../domain/attendance/localTime.js";
import { FIRST_PERIOD_MONTH, periodsThrough } from "../../domain/payroll/periodRules.js";

/**
 * The payroll periods HR picks from. Nobody types them in: the payroll period job calls `ensurePeriods`.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/PayrollPeriodRepository").PayrollPeriodRepository} deps.payrollPeriodRepository
 * @param {number} [deps.utcOffsetMinutes] the workplace clock, which decides what month it is
 * @param {string} [deps.firstMonth] "YYYY-MM"
 */
export const createPayrollPeriodUseCases = ({
  payrollPeriodRepository,
  utcOffsetMinutes = 0,
  firstMonth = FIRST_PERIOD_MONTH,
}) => ({
  /** Every stored period, newest first. */
  async listPeriods() {
    const periods = await payrollPeriodRepository.findAll();
    return [...periods].sort((a, b) => b.from.localeCompare(a.from));
  },

  /**
   * Adds both cut-offs of every month up to the current one that is not stored yet, so a month missed
   * while the server was down is filled in too.
   */
  async ensurePeriods(now = new Date()) {
    const month = localDay(now, utcOffsetMinutes).slice(0, 7);
    return { created: await payrollPeriodRepository.addMissing(periodsThrough(month, firstMonth)) };
  },
});
