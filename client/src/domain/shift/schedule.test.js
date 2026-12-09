import { scheduleOn, toDay } from "./schedule";

const at = (id, effectiveFrom, dateCreated = "2026-01-01") => ({ id, effectiveFrom, dateCreated: new Date(dateCreated) });

test("the shift on a day is the latest assignment started on or before it", () => {
  const history = [at("old", "2026-01-05"), at("april", "2026-04-01"), at("june", "2026-06-01")];

  expect(scheduleOn(history, "2026-01-01")).toEqual({ current: null, next: history[0] });
  expect(scheduleOn(history, "2026-04-01")).toEqual({ current: history[1], next: history[2] });
  expect(scheduleOn(history, "2026-12-01")).toEqual({ current: history[2], next: null });
  expect(scheduleOn([], "2026-04-01")).toEqual({ current: null, next: null });
});

test("of two assignments starting the same day, the one made later wins", () => {
  const first = at("first", "2026-04-01", "2026-03-01");
  const second = at("second", "2026-04-01", "2026-03-02");

  expect(scheduleOn([first, second], "2026-04-02").current).toBe(second);
  expect(scheduleOn([first, second], "2026-03-01").next).toBe(second);
});

test("a day is written from the local calendar", () => {
  expect(toDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
});
