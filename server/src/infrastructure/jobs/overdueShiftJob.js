// The overdue shift job: every few minutes it closes the records of employees who never timed out, one hour
// after their shift was due to end (see attendanceUseCases.stopOverdue).
import { startIntervalJob } from "./intervalJob.js";

export const OVERDUE_SHIFT_INTERVAL_MS = 10 * 60 * 1000;

/**
 * @param {Object} deps
 * @param {{stopOverdue: () => Promise<{stopped: number, skipped: number}>}} deps.attendanceUseCases
 * Other options are startIntervalJob's.
 */
export function startOverdueShiftJob({ attendanceUseCases, intervalMs = OVERDUE_SHIFT_INTERVAL_MS, logger = console, ...options }) {
  return startIntervalJob({
    ...options,
    name: "Overdue shift job",
    intervalMs,
    logger,
    async task() {
      const { stopped, skipped } = await attendanceUseCases.stopOverdue();
      if (stopped) logger.log(`Overdue shift job: stopped ${stopped} shift(s)`);
      if (skipped) logger.log(`Overdue shift job: ${skipped} open record(s) could not be closed automatically and were left open`);
    },
  });
}
