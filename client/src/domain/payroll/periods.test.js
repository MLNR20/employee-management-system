import { defaultPeriod, startedPeriods } from "./periods";

const periods = [
  { from: "2026-11-01", to: "2026-11-15" },
  { from: "2026-11-16", to: "2026-11-30" },
  { from: "2026-12-01", to: "2026-12-15" },
  { from: "2026-12-16", to: "2026-12-31" },
];
const on = (day) => new Date(`${day}T12:00:00`);
const froms = (list) => list.map((period) => period.from);

test("only periods that have started are offered, newest first", () => {
  expect(froms(startedPeriods(periods, on("2026-12-11")))).toEqual(["2026-12-01", "2026-11-16", "2026-11-01"]);
  expect(froms(startedPeriods(periods, on("2026-12-16")))[0]).toBe("2026-12-16");
});

test("the latest finished period is chosen, or the only one there is", () => {
  const pick = (day) => defaultPeriod(startedPeriods(periods, on(day)), on(day))?.from;
  expect(pick("2026-12-11")).toBe("2026-11-16");
  expect(pick("2026-12-16")).toBe("2026-12-01");
  expect(pick("2026-11-30")).toBe("2026-11-01");
  expect(pick("2026-11-03")).toBe("2026-11-01");
  expect(pick("2026-10-01")).toBeUndefined();
});
