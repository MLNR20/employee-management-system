const MINUTES_PER_DAY = 24 * 60;

/** "08:30" to minutes after midnight. */
export const toMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

/** Minutes from one clock time to the next time the other comes round, into the next day if need be. */
export const segmentMinutes = (start, end) => (toMinutes(end) - toMinutes(start) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
