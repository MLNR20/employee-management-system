const hourOf = (time = "") => Number(time.split(":")[0]);

/**
 * Which part of the day a shift belongs to: "night", "mid" or "day". A name that says so wins
 * ("Mid Shift", "Night Shift", "Graveyard"); otherwise it goes by the start time: night from 18:00 to
 * before 04:00, mid from 10:00 to before 18:00, and day in between.
 */
export function shiftPeriod({ name = "", startTime } = {}) {
  if (/night|graveyard/i.test(name)) return "night";
  if (/\bmid\b|mid[- ]?shift|\bmid[- ]?day\b/i.test(name)) return "mid";

  const hour = hourOf(startTime);
  if (hour >= 18 || hour < 4) return "night";
  return hour >= 10 ? "mid" : "day";
}
