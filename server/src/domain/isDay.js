/** True for a real calendar date written "YYYY-MM-DD". */
export const isDay = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value); // rejects 2026-02-30
};
