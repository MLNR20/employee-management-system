import { formatRange, leaveTiming, nextPayrollCutoff, upcomingEvents, weekOf } from "./overview";

test("formats a leave's dates as compactly as the months allow", () => {
  expect(formatRange("2026-12-02", "2026-12-02")).toBe("Dec 2, 2026");
  expect(formatRange("2026-11-23", "2026-11-27")).toBe("Nov 23–27, 2026");
  expect(formatRange("2026-11-30", "2026-12-02")).toBe("Nov 30 – Dec 2, 2026");
  expect(formatRange("2026-12-31", "2027-01-04")).toBe("Dec 31, 2026 – Jan 4, 2027");
});

test("says how overdue or how close a pending leave is", () => {
  expect(leaveTiming("2026-11-23", "2026-12-12")).toEqual({ label: "Overdue 19 days", tone: "overdue" });
  expect(leaveTiming("2026-12-11", "2026-12-12").label).toBe("Overdue 1 day");
  expect(leaveTiming("2026-12-12", "2026-12-12").label).toBe("Starts today");
  expect(leaveTiming("2026-12-15", "2026-12-12")).toEqual({ label: "Starts in 3 days", tone: "soon" });
  expect(leaveTiming("2027-01-12", "2026-12-12").tone).toBe("later");
});

test("finds the working week and the next payroll cut-off", () => {
  expect(weekOf("2026-12-11")).toEqual({ from: "2026-12-07", to: "2026-12-11" });
  expect(weekOf("2026-12-13")).toEqual({ from: "2026-12-07", to: "2026-12-11" });
  expect(nextPayrollCutoff("2026-12-15")).toBe("2026-12-15");
  expect(nextPayrollCutoff("2026-12-16")).toBe("2026-12-31");
  expect(nextPayrollCutoff("2027-02-20")).toBe("2027-02-28");
});

test("lists what is coming up, soonest first", () => {
  const employee = (fullName, hireDate, isActive = true) => ({ fullName, hireDate, isActive });
  const events = upcomingEvents({
    today: "2026-12-12",
    employees: [
      employee("Ana Cruz", "2023-12-20T00:00:00.000Z"),
      employee("Ben Diaz", "2025-12-28T00:00:00.000Z"),
      employee("Cai Lim", "2027-01-04T00:00:00.000Z"),
      employee("Gone Person", "2020-12-13T00:00:00.000Z", false),
      employee("Far Off", "2020-06-01T00:00:00.000Z"),
    ],
  });
  expect(events.map((event) => [event.title, event.detail])).toEqual([
    ["Payroll cutoff", "Tuesday, Dec 15"],
    ["Work anniversary (3 years)", "Ana Cruz +1 more · Dec 20"],
    ["13th month pay deadline", "Thursday, Dec 24"],
    ["New hire starting", "Cai Lim · Jan 4"],
  ]);
});

test("an anniversary just after New Year counts from December, and the 13th month deadline waits until it is near", () => {
  const events = upcomingEvents({
    today: "2026-12-28",
    employees: [{ fullName: "Ana Cruz", hireDate: "2024-01-03", isActive: true }],
  });
  expect(events.map((event) => event.kind)).toEqual(["cutoff", "anniversary"]);
  expect(events[1].title).toBe("Work anniversary (3 years)");
});
