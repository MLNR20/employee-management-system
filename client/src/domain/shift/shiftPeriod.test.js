import { shiftPeriod } from "./shiftPeriod";

test("a shift's name decides its period when it says one", () => {
  expect(shiftPeriod({ name: "Night Shift", startTime: "14:00" })).toBe("night");
  expect(shiftPeriod({ name: "Graveyard", startTime: "08:00" })).toBe("night");
  expect(shiftPeriod({ name: "Midnight crew", startTime: "08:00" })).toBe("night");
  expect(shiftPeriod({ name: "Mid Shift", startTime: "09:00" })).toBe("mid");
  expect(shiftPeriod({ name: "Midshift B", startTime: "09:00" })).toBe("mid");
});

test("otherwise the start time decides", () => {
  expect(shiftPeriod({ name: "A", startTime: "08:00" })).toBe("day");
  expect(shiftPeriod({ name: "B", startTime: "10:00" })).toBe("mid");
  expect(shiftPeriod({ name: "C", startTime: "14:00" })).toBe("mid");
  expect(shiftPeriod({ name: "D", startTime: "18:00" })).toBe("night");
  expect(shiftPeriod({ name: "E", startTime: "00:00" })).toBe("night");
  expect(shiftPeriod({ name: "F", startTime: "04:00" })).toBe("day");
});
