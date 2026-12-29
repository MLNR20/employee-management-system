// Hours worked, overtime and holiday work for a shift assignment, and the holiday calendar.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createWorkShiftUseCases } from "../src/application/shift/workShiftUseCases.js";
import { createShiftAssignmentUseCases } from "../src/application/shift/shiftAssignmentUseCases.js";
import { createHolidayUseCases } from "../src/application/holiday/holidayUseCases.js";
import { createShiftAssignmentRouter } from "../src/presentation/http/routes/shiftRoutes.js";
import { createHolidayRouter } from "../src/presentation/http/routes/holidayRoutes.js";
import { errorHandler } from "../src/presentation/http/middleware/errorHandler.js";
import {
  InMemoryAttendanceRepository,
  InMemoryHolidayRepository,
  InMemoryShiftAssignmentRepository,
  InMemoryWorkShiftRepository,
  createInMemoryEmployeeRepository,
} from "./fakes.js";

const ADMIN = "000000000000000000000b01";
let server;
let base;
let employee;
let shift;
let assignments;
let attendanceRepository;

before(async () => {
  const workShiftRepository = new InMemoryWorkShiftRepository();
  const employeeRepository = createInMemoryEmployeeRepository();
  const holidayRepository = new InMemoryHolidayRepository();
  attendanceRepository = new InMemoryAttendanceRepository();
  employee = await employeeRepository.create({ first_name: "Ann", last_name: "Lee", email: "ann@example.com" });
  shift = await createWorkShiftUseCases({ workShiftRepository }).addWorkShift({ name: "Day", startTime: "08:00", endTime: "17:00" });
  assignments = createShiftAssignmentUseCases({
    shiftAssignmentRepository: new InMemoryShiftAssignmentRepository(),
    workShiftRepository,
    employeeRepository,
    attendanceRepository,
    holidayRepository,
  });

  const app = express();
  app.use(express.json());
  const requireAuth = (req, res, next) => {
    req.user = { id: ADMIN };
    next();
  };
  app.use("/shift-assignments", createShiftAssignmentRouter({ shiftAssignmentUseCases: assignments, requireAuth }));
  app.use("/holidays", createHolidayRouter({ holidayUseCases: createHolidayUseCases({ holidayRepository }), requireAuth }));
  app.use(errorHandler);
  await new Promise((resolve) => (server = app.listen(0, resolve)));
  base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

const call = async (method, path, body) => {
  const response = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json().catch(() => null) };
};

/** A day timed in at 08:00 with an hour of lunch; `out` is the time out, or null while still in. */
const worked = (date, out, overtimeHours = 0) =>
  attendanceRepository.create({
    overtimeHours, // approved overtime, as stored on the record
    employeeId: employee.id,
    date,
    timeIn: new Date(`${date}T08:00:00Z`),
    lunchOut: new Date(`${date}T12:00:00Z`),
    lunchIn: new Date(`${date}T13:00:00Z`),
    timeOut: out ? new Date(`${date}T${out}:00Z`) : null,
  });

test("the holiday calendar takes one real date each", async () => {
  const created = await call("POST", "/holidays/", { date: "2026-03-03", name: " Founding Day " });
  assert.equal(created.status, 200);
  assert.equal(created.body.name, "Founding Day");
  assert.equal((await call("POST", "/holidays/", { date: "2026-03-03", name: "Again" })).status, 409);
  assert.equal((await call("POST", "/holidays/", { date: "2026-02-30", name: "No such day" })).status, 400);
  assert.equal((await call("POST", "/holidays/", { date: "2026-03-04" })).status, 400);
  assert.equal((await call("PUT", `/holidays/${created.body._id}`, { name: "Charter Day" })).status, 200);
  assert.equal((await call("GET", `/holidays/${created.body._id}`)).body.date, "2026-03-03");
});

test("an assignment reports hours worked, overtime and holiday work", async () => {
  const assign = (effectiveFrom) => assignments.assignShift({ employeeId: employee.id, shiftId: shift.id, effectiveFrom }, ADMIN);
  const hours = async (id) => (await call("GET", `/shift-assignments/${id}/hours`)).body;
  const first = await assign("2026-03-02");

  await worked("2026-03-01", "17:00"); // before the assignment
  await worked("2026-03-02", "19:30", 2.5); // Monday: 10.5 hours, 2.5 approved
  await worked("2026-03-03", "15:00"); // holiday, short day
  await worked("2026-03-07", "13:00"); // Saturday, not a work day: no overtime unless approved
  await worked("2026-03-09", "17:00"); // after the next assignment takes over
  await worked("2026-03-10", null); // still timed in
  const second = await assign("2026-03-09");

  const report = await hours(first.id);
  assert.deepEqual(report.days, [
    { date: "2026-03-02", hoursWorked: 10.5, overtimeHours: 2.5, isHoliday: false },
    { date: "2026-03-03", hoursWorked: 6, overtimeHours: 0, isHoliday: true },
    { date: "2026-03-07", hoursWorked: 4, overtimeHours: 0, isHoliday: false },
  ]);
  assert.equal(report.hoursWorked, 20.5);
  assert.equal(report.overtimeHours, 2.5);

  assert.deepEqual((await hours(second.id)).days.map((day) => day.date), ["2026-03-09"]);

  // Of two assignments starting the same day, the newer one has the days.
  const replacement = await assign("2026-03-09");
  assert.deepEqual((await hours(second.id)).days, []);
  assert.equal((await hours(replacement.id)).hoursWorked, 8);

  assert.equal((await call("GET", "/shift-assignments/nope/hours")).status, 404);
});
