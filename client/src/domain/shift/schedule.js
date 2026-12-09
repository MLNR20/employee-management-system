// Which shift someone is on, read from their assignment history: the same rule the server applies.

/** A date as "YYYY-MM-DD" on this computer's clock. */
export const toDay = (date = new Date()) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");

/** Newest first: by start day, and between two starting the same day the one made later wins. */
export const newestFirst = (assignments) =>
  [...assignments].sort(
    (a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || new Date(b.dateCreated) - new Date(a.dateCreated)
  );

/**
 * From one employee's assignments: the one in force on `day`, and the next one still to start.
 * Either is null when there is none.
 */
export function scheduleOn(assignments, day) {
  const sorted = newestFirst(assignments);
  const current = sorted.find((a) => a.effectiveFrom <= day) ?? null;

  const later = sorted.filter((a) => a.effectiveFrom > day);
  const nextDay = later[later.length - 1]?.effectiveFrom;
  const next = later.find((a) => a.effectiveFrom === nextDay) ?? null;

  return { current, next };
}
