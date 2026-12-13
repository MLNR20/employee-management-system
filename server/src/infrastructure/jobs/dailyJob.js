// A reusable cron job: runs a task every day at 00:05 on the workplace clock (cron "5 0 * * *"), and once
// when started, which covers whatever was missed while the server was asleep or down.

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
const RUN_AT_MINUTES = 5; // after midnight

/** How long from `now` until the next 00:05 on a clock that is `utcOffsetMinutes` ahead of UTC. */
export function msUntilNextRun(now, utcOffsetMinutes = 0) {
  const local = now.getTime() + utcOffsetMinutes * MS_PER_MINUTE;
  const today = Math.floor(local / MS_PER_DAY) * MS_PER_DAY + RUN_AT_MINUTES * MS_PER_MINUTE;
  return (today > local ? today : today + MS_PER_DAY) - local;
}

/**
 * Starts a job. A run that fails is logged and tried again the next day; it never stops the server.
 *
 * @param {Object} deps
 * @param {string} deps.name what a failure is logged as
 * @param {() => Promise<void>} deps.task
 * @param {number} [deps.utcOffsetMinutes]
 * @returns {{firstRun: Promise<void>, stop: () => void}}
 */
export function startDailyJob({
  name,
  task,
  utcOffsetMinutes = 0,
  now = () => new Date(),
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  logger = console,
}) {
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
    timer = setTimer(() => run().then(scheduleNext), msUntilNextRun(now(), utcOffsetMinutes));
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
