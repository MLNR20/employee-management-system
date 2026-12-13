// The milestone job: a daily job (see dailyJob.js) that looks for upcoming work anniversaries and
// birthdays and hands them to each listener. The dashboard works the same list out on every request, so
// it does not wait for this job; a listener is for anything that has to happen on its own.
import { startDailyJob } from "./dailyJob.js";

/** The default listener: says in the server log how many are coming up. */
export const logMilestones = (milestones, logger = console) => {
  for (const kind of new Set(milestones.map((milestone) => milestone.kind))) {
    const count = milestones.filter((milestone) => milestone.kind === kind).length;
    logger.log(`Milestone job: ${count} upcoming ${kind} milestone(s)`);
  }
};

/**
 * @param {Object} deps
 * @param {{upcoming: () => Promise<Array>}} deps.milestoneUseCases
 * @param {Array<(milestones: Array) => unknown>} [deps.listeners] called in order with every run's list
 * Other options are startDailyJob's.
 */
export function startMilestoneJob({ milestoneUseCases, listeners = [logMilestones], ...options }) {
  return startDailyJob({
    ...options,
    name: "Milestone job",
    async task() {
      const milestones = await milestoneUseCases.upcoming();
      for (const listener of listeners) await listener(milestones);
    },
  });
}
