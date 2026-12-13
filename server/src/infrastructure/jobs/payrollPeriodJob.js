// The payroll period job: a daily job (see dailyJob.js) that creates the cut-offs of any month that has
// begun. scripts/generatePayrollPeriods.js does the same work once, for an outside scheduler.
import { startDailyJob } from "./dailyJob.js";

export { msUntilNextRun } from "./dailyJob.js";

/**
 * @param {Object} deps
 * @param {{ensurePeriods: (now: Date) => Promise<{created: number}>}} deps.payrollPeriodUseCases
 * Other options are startDailyJob's.
 */
export function startPayrollPeriodJob({ payrollPeriodUseCases, now = () => new Date(), logger = console, ...options }) {
  return startDailyJob({
    ...options,
    name: "Payroll period job",
    now,
    logger,
    async task() {
      const { created } = await payrollPeriodUseCases.ensurePeriods(now());
      if (created) logger.log(`Payroll period job: created ${created} payroll periods`);
    },
  });
}
