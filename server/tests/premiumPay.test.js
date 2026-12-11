// Overtime, night differential and holiday premiums in payroll and final pay.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayPay } from "../src/domain/payroll/premiumRules.js";
import { buildPayroll } from "../src/domain/payroll/payrollRules.js";
import { buildFinalPay } from "../src/domain/payroll/finalPayRules.js";
import { assertValidHoliday, pickHolidayFields } from "../src/domain/holiday/holidayRules.js";

const night = { date: "2026-11-18", hoursWorked: 9.25, hourlyRate: 125, overtimeHours: 2, nightHours: 6 };
const parts = ({ basicPay, holidayPay, overtimePay, nightPay, pay }) => [basicPay, holidayPay, overtimePay, nightPay, pay];

test("each premium is added to the basic pay", () => {
  assert.deepEqual(parts(dayPay(night)), [1156.25, 0, 62.5, 75, 1293.75]);
  assert.deepEqual(parts(dayPay(night, "regular")), [1156.25, 1156.25, 150, 150, 2612.5]);
  assert.deepEqual(parts(dayPay(night, "special")), [1156.25, 346.88, 97.5, 97.5, 1698.13]);
  assert.deepEqual(parts(dayPay({ hoursWorked: 8, hourlyRate: 100 })), [800, 0, 0, 0, 800], "an older record");
  assert.deepEqual(parts(dayPay({ hoursWorked: null, hourlyRate: 100 }, "regular")), [0, 0, 0, 0, 0], "still in");
});

test("premium hours never exceed the hours worked", () => {
  const result = dayPay({ hoursWorked: 1.5, hourlyRate: 100, overtimeHours: 3, nightHours: 4 });
  assert.deepEqual([result.overtimeHours, result.nightHours, result.pay], [1, 1, 185]);
});

const employee = { id: "e1", first_name: "A", last_name: "B", email: "a@b.c", position: "x", salary: 22000 };
const record = (date, extra) => ({ employeeId: "e1", date, hoursWorked: 8, hourlyRate: 100, ...extra });

test("the report adds the premiums into gross pay, by the holiday table", () => {
  const { data, totals } = buildPayroll({
    employees: [employee],
    attendance: [record("2026-11-02", { overtimeHours: 1 }), record("2026-11-03", { nightHours: 2 })],
    rates: [],
    holidays: [{ date: "2026-11-03", type: "special" }],
    deductionRules: [{ name: "Tax", method: "percent", percent: 10, base: "gross" }],
    from: "2026-11-01",
    to: "2026-11-15",
  });
  const [row] = data;
  assert.deepEqual(
    [row.basicPay, row.overtimePay, row.nightPay, row.holidayPay, row.grossPay],
    [1600, 25, 26, 240, 1891]
  );
  assert.deepEqual([row.overtimeHours, row.nightHours], [1, 2]);
  assert.deepEqual([totals.grossPay, totals.netPay], [1891, 1701.9], "deductions come off the whole gross");
  assert.deepEqual(row.days.map((day) => day.holidayType), [null, "special"]);
});

test("final pay includes premiums in unpaid salary but not in the 13th month", () => {
  const result = buildFinalPay({
    employee,
    attendance: [record("2026-11-02", { overtimeHours: 2 })],
    rates: [],
    deductionRules: [],
    paidLeave: [],
    holidays: [{ date: "2026-11-02", type: "regular" }],
    lastWorkingDay: "2026-11-02",
    options: { from: "2026-11-01", leaveDays: null, adjustments: [] },
  });
  assert.equal(result.unpaidSalary, 1720); // 800 basic + 800 holiday + 2 x 200 x 0.3
  assert.equal(result.earnedThisYear, 800);
  assert.equal(result.thirteenthMonth, 66.67);
});

test("a holiday is regular or special", () => {
  const holiday = { date: "2026-11-30", name: "Day" };
  assert.doesNotThrow(() => assertValidHoliday({ ...holiday, type: "special" }));
  assert.throws(() => assertValidHoliday({ ...holiday, type: "bank" }), /regular or special/);
  assert.equal("type" in pickHolidayFields({ ...holiday, type: "" }), false);
});
