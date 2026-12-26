// A reusable repeating job, the shorter-period sibling of dailyJob.js: runs a task when started and then
// again `intervalMs` after each run finishes, so two runs never overlap.

/**
 * @param {Object} deps
 * @param {string} deps.name what a failure is logged as
 * @param {() => Promise<void>} deps.task
 * @param {number} deps.intervalMs
 * @returns {{firstRun: Promise<void>, stop: () => void}}
 */
export function startIntervalJob({ name, task, intervalMs, setTimer = setTimeout, clearTimer = clearTimeout, logger = console }) {
  let timer;
  let stopped = false;

  const run = async () => {
    try {
      await task();
    } catch (error) {
      logger.error(`${name} failed`, error);
    }
  };

  const scheduleNext = () => {
    if (stopped) return;
    timer = setTimer(() => run().then(scheduleNext), intervalMs);
    timer?.unref?.(); // the job alone does not keep the process running
  };

  return {
    firstRun: run().then(scheduleNext),
    stop() {
      stopped = true;
      clearTimer(timer);
    },
  };
}
