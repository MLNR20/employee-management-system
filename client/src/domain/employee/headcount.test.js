import { headcountByDepartment, monthlyHeadcount } from "./headcount";

const person = (hireDate, extra = {}) => ({ hireDate, isActive: true, separation: null, ...extra });
const today = new Date(2026, 11, 12);

test("each month counts who was employed at its end, who joined and who left", () => {
  const months = monthlyHeadcount(
    [
      person("2026-10-15T00:00:00.000Z"),
      person("2026-11-02T00:00:00.000Z", { isActive: false, separation: { lastWorkingDay: "2026-12-04" } }),
      person("2026-12-01T00:00:00.000Z", { separation: { lastWorkingDay: "2026-12-31" } }), // leaving later
      person("2026-10-01T00:00:00.000Z", { isActive: false }), // no record of when they left
    ],
    { months: 3, today }
  );

  expect(months).toEqual([
    { date: "2026-10-01", employees: 1, hired: 1, left: 0 },
    { date: "2026-11-01", employees: 2, hired: 1, left: 0 },
    { date: "2026-12-01", employees: 2, hired: 1, left: 1 },
  ]);
});

test("departments count current employees, largest first", () => {
  const rows = headcountByDepartment([
    person("2026-01-01", { department: "Sales" }),
    person("2026-01-01", { department: "IT" }),
    person("2026-01-01", { department: "IT" }),
    person("2026-01-01", { department: "" }),
    person("2026-01-01", { department: "Sales", isActive: false }),
  ]);

  expect(rows).toEqual([
    { department: "IT", count: 2 },
    { department: "No department", count: 1 },
    { department: "Sales", count: 1 },
  ]);
});
