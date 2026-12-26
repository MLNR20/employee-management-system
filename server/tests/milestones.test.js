import { test } from "node:test";
import assert from "node:assert/strict";
import { upcomingMilestones } from "../src/domain/milestone/milestoneRules.js";
import { createMilestoneUseCases } from "../src/application/milestone/milestoneUseCases.js";
import { startMilestoneJob } from "../src/infrastructure/jobs/milestoneJob.js";
import { assertValidEmployee, pickEmployeeFields } from "../src/domain/employee/employeeRules.js";
import { createInMemoryEmployeeRepository } from "./fakes.js";

const person = (first_name, hireDate, birthDate = "", isActive = true) => ({
  id: first_name, first_name, last_name: "X", hireDate: hireDate && new Date(hireDate), birthDate, isActive,
});

test("an anniversary shows 7 weeks ahead and a birthday 2 weeks ahead, soonest first", () => {
  const found = upcomingMilestones(
    [
      person("Edge", "2023-01-31"), // 49 days after 13 December
      person("Past", "2023-02-01"), // 50 days: too far
      person("Cake", null, "1990-12-27"), // 14 days
      person("Later", null, "1990-12-28"), // 15 days
      person("Today", "2020-06-01", "1988-12-13"),
      person("Fresh", "2026-12-13"), // joined today: not an anniversary
      person("Gone", "2020-12-20", "1990-12-20", false),
    ],
    "2026-12-13"
  );
  assert.deepEqual(
    found.map(({ kind, name, date, daysAway, years }) => [kind, name, date, daysAway, years]),
    [
      ["birthday", "Today X", "2026-12-13", 0, null],
      ["birthday", "Cake X", "2026-12-27", 14, null],
      ["anniversary", "Edge X", "2027-01-31", 49, 4],
    ]
  );
  assert.ok(!JSON.stringify(found).includes("1990"), "the birth year is not given out");
});

test("29 February is marked on 1 March outside leap years", () => {
  const born = [person("Leap", null, "1996-02-29")];
  assert.equal(upcomingMilestones(born, "2027-02-20")[0].date, "2027-03-01");
  assert.equal(upcomingMilestones(born, "2028-02-20")[0].date, "2028-02-29");
});

test("the job hands each run's milestones to every listener", async () => {
  const employeeRepository = createInMemoryEmployeeRepository();
  await employeeRepository.create({ first_name: "Ana", last_name: "Cruz", hireDate: "2023-12-20", isActive: true });
  // Already the 13th at UTC+8.
  const milestoneUseCases = createMilestoneUseCases({ employeeRepository, utcOffsetMinutes: 480, now: () => new Date("2026-12-12T20:00:00Z") });
  const heard = [];
  const job = startMilestoneJob({
    milestoneUseCases,
    listeners: [(milestones) => heard.push(...milestones)],
    setTimer: () => undefined,
  });
  await job.firstRun;
  job.stop();
  assert.deepEqual(heard.map((m) => [m.name, m.daysAway, m.years]), [["Ana Cruz", 7, 3]]);
});

test("a birth date is optional, must be a past date, and a blank one clears it", () => {
  const employee = { first_name: "Ana", last_name: "Cruz", email: "a@x.com", position: "Dev", departmentId: "dep-1", salary: 1 };
  assert.doesNotThrow(() => assertValidEmployee(employee));
  assert.doesNotThrow(() => assertValidEmployee({ ...employee, birthDate: "1990-05-04" }));
  for (const birthDate of ["1990-02-30", "2999-01-01", "1899-12-31", "May 4"]) {
    assert.throws(() => assertValidEmployee({ ...employee, birthDate }), /birthDate/);
  }
  assert.equal(pickEmployeeFields({ birthDate: "" }).birthDate, "");
  assert.ok(!("birthDate" in pickEmployeeFields({})));
});
