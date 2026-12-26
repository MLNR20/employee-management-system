// Overlapping leave, the paid days an approval creates, closing overdue shifts, and the rate of a moved record.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAttendanceUseCases } from "../src/application/attendance/attendanceUseCases.js";
import { createLeaveRequestUseCases } from "../src/application/leave/leaveRequestUseCases.js";
import { createPayrollUseCases } from "../src/application/payroll/payrollUseCases.js";
import { createShiftAssignmentUseCases } from "../src/application/shift/shiftAssignmentUseCases.js";
import { LeaveOverlapValidator } from "../src/application/leave/LeaveOverlapValidator.js";
import { startOverdueShiftJob } from "../src/infrastructure/jobs/overdueShiftJob.js";
import { InvalidStateError, ValidationError } from "../src/domain/errors.js";
import {
  InMemoryAdministratorRepository,
  InMemoryAttendanceRepository,
  InMemoryHolidayRepository,
  InMemoryLeaveApprovalRepository,
  InMemoryLeaveBalanceRepository,
  InMemoryLeaveRequestRepository,
  InMemorySalaryRateRepository,
  InMemoryShiftAssignmentRepository,
  InMemoryWorkShiftRepository,
  createInMemoryEmployeeRepository,
  createInMemoryLeaveTypeRepository,
} from "./fakes.js";

const ADMIN = "000000000000000000000b01";
const at = (time, day = "2026-03-02") => new Date(`${day}T${time}Z`); // 2026-03-02 is a Monday
const dayShift = { id: "shift-day", startTime: "08:00", endTime: "17:00", workDays: [1, 2, 3, 4, 5], scheduledWorkHours: 8, lunchMinutes: 60 };
const nightShift = { ...dayShift, id: "shift-night", startTime: "22:00", endTime: "06:00" };

async function setup({ shift = dayShift, utcOffsetMinutes = 0 } = {}) {
  let current = at("08:00");
  const repos = {
    employeeRepository: createInMemoryEmployeeRepository(),
    attendanceRepository: new InMemoryAttendanceRepository(),
    salaryRateRepository: new InMemorySalaryRateRepository(),
    holidayRepository: new InMemoryHolidayRepository(),
    leaveRequestRepository: new InMemoryLeaveRequestRepository(),
    leaveApprovalRepository: new InMemoryLeaveApprovalRepository(),
    leaveBalanceRepository: new InMemoryLeaveBalanceRepository(),
    leaveTypeRepository: createInMemoryLeaveTypeRepository(),
    administratorRepository: new InMemoryAdministratorRepository(),
  };
  repos.administratorRepository.findById = async (id) => (id === ADMIN ? { id } : null);
  const shiftLookup = { effectiveShift: async () => shift };
  const attendance = createAttendanceUseCases({ ...repos, shiftLookup, utcOffsetMinutes, now: () => current });
  const leave = createLeaveRequestUseCases({ ...repos, shiftLookup, utcOffsetMinutes });
  const payroll = createPayrollUseCases(repos);

  const hire = async (name, rate) => {
    const employee = await repos.employeeRepository.create({ first_name: name, last_name: "Lee", email: `${name}@x.test` });
    if (rate) await setRate(employee.id, rate, "2026-01-01");
    return employee;
  };
  const setRate = (employeeId, hourlyRate, effectiveFrom) =>
    repos.salaryRateRepository.create({ employeeId, hourlyRate, effectiveFrom, assignedBy: ADMIN });
  const leaveType = async (isPaid, employee) => {
    const type = await repos.leaveTypeRepository.create({ name: isPaid ? "Vacation" : "Unpaid", isPaid });
    await repos.leaveBalanceRepository.create({ employeeId: employee.id, leaveTypeId: type.id, maxLeaves: 15, availableLeaves: 15 });
    return type;
  };
  const file = (employee, type, startDate, endDate = startDate) =>
    leave.fileLeave({ employeeId: employee.id, leaveTypeId: type.id, startDate, endDate });
  const approve = (request) => leave.approveLeave(request.id, { approverId: ADMIN });
  const records = (employee) => repos.attendanceRepository.findBetween("2026-01-01", "2026-12-31", employee.id);
  const balance = async (employee) => (await repos.leaveBalanceRepository.findByEmployeeId(employee.id))[0].availableLeaves;
  const setNow = (time, day) => (current = at(time, day));

  return { ...repos, attendance, leave, payroll, hire, setRate, leaveType, file, approve, records, balance, setNow };
}

// ---- overlapping leave ----

test("filing is refused over a pending or approved request, at either edge and inside it", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const type = await s.leaveType(true, ann);
  const first = await s.file(ann, type, "2026-03-03", "2026-03-05");

  for (const status of ["pending", "approved"]) {
    if (status === "approved") await s.approve(first);
    for (const [from, to] of [["2026-03-05", "2026-03-06"], ["2026-03-02", "2026-03-03"], ["2026-03-04", "2026-03-04"], ["2026-03-02", "2026-03-06"]]) {
      await assert.rejects(s.file(ann, type, from, to), new RegExp(`overlap an? ${status} leave request`), `${from}..${to} ${status}`);
    }
  }
  // The days either side are free.
  await s.file(ann, type, "2026-03-02");
  await s.file(ann, type, "2026-03-06");
});

test("rejected and cancelled requests, and other employees, do not block", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const bea = await s.hire("Bea", 100);
  const type = await s.leaveType(true, ann);
  await s.leaveBalanceRepository.create({ employeeId: bea.id, leaveTypeId: type.id, maxLeaves: 15, availableLeaves: 15 });

  await s.leave.rejectLeave((await s.file(ann, type, "2026-03-03")).id, { approverId: ADMIN });
  await s.leave.cancelLeave((await s.file(ann, type, "2026-03-03")).id);
  await s.file(bea, type, "2026-03-03");
  assert.equal((await s.file(ann, type, "2026-03-03")).status, "pending");
});

test("approval checks again, ignoring the request being approved", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const type = await s.leaveType(true, ann);
  const request = await s.file(ann, type, "2026-03-03");
  // A clash that got in without being filed here (old data, an import).
  const other = await s.leaveRequestRepository.create({ ...request, id: undefined });

  await assert.rejects(s.approve(request), /overlap a pending leave request/);
  assert.equal(await s.balance(ann), 15, "nothing is deducted");
  await s.leave.cancelLeave(other.id);
  assert.equal((await s.approve(request)).status, "approved");
});

test("two filings of the same days at once leave only one", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const type = await s.leaveType(true, ann);
  const results = await Promise.allSettled([s.file(ann, type, "2026-03-03"), s.file(ann, type, "2026-03-03")]);
  assert.deepEqual(results.map((result) => result.status).sort(), ["fulfilled", "rejected"]);
});

test("the validator refuses dates in the wrong order", async () => {
  const validator = new LeaveOverlapValidator(new InMemoryLeaveRequestRepository());
  await assert.rejects(
    validator.validate({ employeeId: "e", dateFrom: new Date("2026-03-04"), dateTo: new Date("2026-03-03"), status: "pending" }),
    ValidationError
  );
});

// ---- paid days ----

test("approving paid leave creates an 8 hour day for each working day, at that day's rate", async () => {
  const s = await setup({ utcOffsetMinutes: 480 });
  const ann = await s.hire("Ann", 100);
  await s.setRate(ann.id, 150, "2026-03-05"); // a raise part way through the leave
  await s.holidayRepository.create({ date: "2026-03-04", name: "Holiday" });
  const type = await s.leaveType(true, ann);
  const request = await s.file(ann, type, "2026-03-03", "2026-03-06");
  await s.approve(request);

  const created = await s.records(ann);
  assert.deepEqual(
    created.map((r) => [r.date, r.hoursWorked, r.hourlyRate, r.leaveRequestId === request.id]),
    [["2026-03-03", 8, 100, true], ["2026-03-05", 8, 150, true], ["2026-03-06", 8, 150, true]]
  );
  assert.equal(created[0].timeIn.toISOString(), "2026-03-03T00:00:00.000Z", "08:00 on a clock 8 hours ahead");

  const { data } = await s.payroll.report({ from: "2026-03-01", to: "2026-03-15" });
  assert.equal(data[0].grossPay, 8 * 100 + 8 * 150 * 2);
});

test("a holiday declared after approval adds no premium to a leave day", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const type = await s.leaveType(true, ann);
  await s.approve(await s.file(ann, type, "2026-03-03"));
  await s.holidayRepository.create({ date: "2026-03-03", name: "Declared late" });

  const { data } = await s.payroll.report({ from: "2026-03-01", to: "2026-03-15" });
  assert.equal(data[0].grossPay, 800);
});

test("approving unpaid leave creates no days", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const type = await s.leaveType(false, ann);
  await s.approve(await s.file(ann, type, "2026-03-03", "2026-03-04"));
  assert.equal((await s.records(ann)).length, 0);
  assert.equal(await s.balance(ann), 13);
});

test("approving twice, one after the other or at once, pays the days once", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const type = await s.leaveType(true, ann);
  const request = await s.file(ann, type, "2026-03-03", "2026-03-04");

  const results = await Promise.allSettled([s.approve(request), s.approve(request)]);
  assert.deepEqual(results.map((result) => result.status).sort(), ["fulfilled", "rejected"]);
  await assert.rejects(s.approve(request), InvalidStateError);
  assert.equal((await s.records(ann)).length, 2);
  assert.equal(await s.balance(ann), 13);
});

test("a day that already has a time record is not paid again", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const type = await s.leaveType(true, ann);
  const request = await s.file(ann, type, "2026-03-02", "2026-03-03");
  await s.attendance.timeIn(ann.id); // worked on the 2nd after all
  await s.approve(request);

  const created = await s.records(ann);
  assert.equal(created.length, 2);
  assert.equal(created.filter((r) => r.leaveRequestId).length, 1);
});

test("paid leave with no rate to pay it at is refused, and changes nothing", async () => {
  const s = await setup();
  const ann = await s.hire("Ann"); // no rate and no salary
  const type = await s.leaveType(true, ann);
  const request = await s.file(ann, type, "2026-03-03");

  await assert.rejects(s.approve(request), /no hourly rate/);
  assert.equal((await s.leaveRequestRepository.findById(request.id)).status, "pending");
  assert.equal(await s.balance(ann), 15);
  assert.equal((await s.records(ann)).length, 0);
});

test("leave days are not counted as hours worked on the shift", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const type = await s.leaveType(true, ann);
  await s.approve(await s.file(ann, type, "2026-03-03"));

  const workShiftRepository = new InMemoryWorkShiftRepository();
  const shiftAssignmentRepository = new InMemoryShiftAssignmentRepository();
  const shift = await workShiftRepository.create({ name: "Day", startTime: "08:00", endTime: "17:00" });
  const assignment = await shiftAssignmentRepository.create({ employeeId: ann.id, shiftId: shift.id, effectiveFrom: "2026-01-01" });
  const shifts = createShiftAssignmentUseCases({ ...s, workShiftRepository, shiftAssignmentRepository });
  assert.equal((await shifts.assignmentHours(assignment.id)).hoursWorked, 0);
});

// ---- overdue shifts ----

test("an open shift is closed from exactly one hour after its scheduled end, stamped at that moment", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  await s.attendance.timeIn(ann.id);

  s.setNow("17:59:59.999");
  assert.deepEqual(await s.attendance.stopOverdue(), { stopped: 0, skipped: 0 });
  s.setNow("18:00");
  assert.deepEqual(await s.attendance.stopOverdue(), { stopped: 1, skipped: 0 });

  const [record] = await s.records(ann);
  assert.equal(record.timeOut.toISOString(), "2026-03-02T18:00:00.000Z");
  assert.equal(record.autoStoppedAt.toISOString(), "2026-03-02T18:00:00.000Z");
  assert.equal(record.hoursWorked, 10, "no lunch was recorded");
  assert.equal(record.overtimeHours, 0, "nobody confirmed the extra hour");
  assert.deepEqual(await s.attendance.stopOverdue(), { stopped: 0, skipped: 0 });
});

test("a job that runs days late still stops the shift at its own cutoff, and ends an open lunch", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  await s.attendance.timeIn(ann.id);
  s.setNow("12:00");
  await s.attendance.lunchOut(ann.id);
  s.setNow("09:00", "2026-03-05");

  await s.attendance.stopOverdue();
  const [record] = await s.records(ann);
  assert.equal(record.timeOut.toISOString(), "2026-03-02T18:00:00.000Z");
  assert.equal(record.lunchIn.toISOString(), "2026-03-02T13:00:00.000Z");
  assert.equal(record.hoursWorked, 9);
});

test("a night shift is measured from the end it has the next morning", async () => {
  const s = await setup({ shift: nightShift });
  const ann = await s.hire("Ann", 100);
  s.setNow("22:00");
  await s.attendance.timeIn(ann.id);

  s.setNow("06:59", "2026-03-03");
  assert.equal((await s.attendance.stopOverdue()).stopped, 0);
  s.setNow("07:00", "2026-03-03");
  assert.equal((await s.attendance.stopOverdue()).stopped, 1);
});

test("records with no scheduled end are left open", async () => {
  for (const { shift, day } of [{ shift: null, day: "2026-03-02" }, { shift: dayShift, day: "2026-03-07" }]) {
    const s = await setup({ shift });
    const ann = await s.hire("Ann", 100);
    s.setNow("08:00", day); // no shift, then a Saturday
    await s.attendance.timeIn(ann.id);
    s.setNow("08:00", "2026-03-20");
    assert.deepEqual(await s.attendance.stopOverdue(), { stopped: 0, skipped: 1 });
  }
});

test("the job logs how many shifts it closed", async () => {
  const lines = [];
  const job = startOverdueShiftJob({
    attendanceUseCases: { stopOverdue: async () => ({ stopped: 3, skipped: 0 }) },
    logger: { log: (line) => lines.push(line), error: () => {} },
    setTimer: () => ({}),
  });
  await job.firstRun;
  job.stop();
  assert.deepEqual(lines, ["Overdue shift job: stopped 3 shift(s)"]);
});

// ---- moving a record ----

const recorded = async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const record = await s.attendance.timeIn(ann.id);
  s.setNow("16:00");
  await s.attendance.timeOut(ann.id);
  return { s, ann, record };
};

test("a moved record takes the new employee's latest rate for that day, and payroll pays it", async () => {
  const { s, record } = await recorded();
  const bea = await s.hire("Bea", 1000);
  await s.setRate(bea.id, 1200, "2026-02-01");
  await s.setRate(bea.id, 2000, "2026-06-01"); // not yet in force on the record's day
  await s.holidayRepository.create({ date: "2026-03-02", name: "Holiday" });

  const moved = await s.attendance.updateAttendance(record.id, { employeeId: bea.id });
  assert.equal(moved.hourlyRate, 1200);

  const { data } = await s.payroll.report({ from: "2026-03-01", to: "2026-03-15" });
  const row = data.find((r) => r.employeeId === bea.id);
  assert.deepEqual([row.basicPay, row.holidayPay, row.grossPay], [9600, 9600, 19200]);
  assert.equal(data.find((r) => r.employeeId !== bea.id).grossPay, 0);
});

test("a move to an employee with no rate on file is refused, even if they have a salary", async () => {
  const { s, ann, record } = await recorded();
  const cara = await s.employeeRepository.create({ first_name: "Cara", last_name: "Lee", salary: 17600 });

  await assert.rejects(s.attendance.updateAttendance(record.id, { employeeId: cara.id }), /no hourly rate on file/);
  const kept = await s.attendanceRepository.findById(record.id);
  assert.deepEqual([kept.employeeId, kept.hourlyRate], [ann.id, 100]);
});

test("a paid leave day cannot be moved to someone else", async () => {
  const s = await setup();
  const ann = await s.hire("Ann", 100);
  const bea = await s.hire("Bea", 200);
  const type = await s.leaveType(true, ann);
  await s.approve(await s.file(ann, type, "2026-03-03"));
  const [day] = await s.records(ann);
  await assert.rejects(s.attendance.updateAttendance(day.id, { employeeId: bea.id }), /pays an approved leave/);
});
