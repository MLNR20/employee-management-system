// Overtime requests, their notifications, the pay cap, and paying approved overtime only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createOvertimeRequestUseCases } from "../src/application/overtime/overtimeRequestUseCases.js";
import { OvertimeComputationValidator } from "../src/application/overtime/OvertimeComputationValidator.js";
import { createAttendanceUseCases } from "../src/application/attendance/attendanceUseCases.js";
import { createLeaveRequestUseCases } from "../src/application/leave/leaveRequestUseCases.js";
import { createPayrollUseCases } from "../src/application/payroll/payrollUseCases.js";
import { payableTotals } from "../src/domain/overtime/payableTime.js";
import { OvertimeRequest, OvertimeRequestFeedback } from "../src/domain/overtime/OvertimeRequest.js";
import { InvalidStateError, NotFoundError, ValidationError } from "../src/domain/errors.js";
import {
  InMemoryAttendanceRepository,
  InMemoryLeaveApprovalRepository,
  InMemoryLeaveBalanceRepository,
  InMemoryLeaveRequestRepository,
  InMemoryOvertimeRequestFeedbackRepository,
  InMemoryOvertimeRequestRepository,
  InMemorySalaryRateRepository,
  createInMemoryEmployeeRepository,
  createInMemoryLeaveTypeRepository,
} from "./fakes.js";

const PH = 480; // UTC+8
const DAY = "2026-03-02"; // a Monday
const at = (time, day = DAY) => new Date(`${day}T${time}:00+08:00`);
const dayShift = { id: "shift-day", startTime: "08:00", endTime: "17:00", workDays: [1, 2, 3, 4, 5], scheduledWorkHours: 8, lunchMinutes: 60 };

async function setup({ rate = 100 } = {}) {
  let current = at("08:00");
  const sent = [];
  const repos = {
    employeeRepository: createInMemoryEmployeeRepository(),
    attendanceRepository: new InMemoryAttendanceRepository(),
    salaryRateRepository: new InMemorySalaryRateRepository(),
    overtimeRequestRepository: new InMemoryOvertimeRequestRepository(),
    overtimeRequestFeedbackRepository: new InMemoryOvertimeRequestFeedbackRepository(),
  };
  const notificationUseCases = { createNotification: async (message) => sent.push(message) };
  const attendance = createAttendanceUseCases({
    ...repos,
    shiftLookup: { effectiveShift: async () => dayShift },
    utcOffsetMinutes: PH,
    now: () => current,
  });
  const overtime = createOvertimeRequestUseCases({
    ...repos,
    attendanceUseCases: attendance,
    notificationUseCases,
    utcOffsetMinutes: PH,
    now: () => current,
  });
  const payroll = createPayrollUseCases(repos);

  const hire = (name, extra = {}) =>
    repos.employeeRepository.create({ first_name: name, last_name: "Lee", email: `${name}@x.test`, salary: 17600, ...extra });
  const boss = await hire("Mia");
  const other = await hire("Omar");
  const ann = await hire("Ann", { managerId: boss.id });
  if (rate) await repos.salaryRateRepository.create({ employeeId: ann.id, hourlyRate: rate, effectiveFrom: "2026-01-01" });

  const ask = (from = "17:00", to = "20:00", extra = {}) =>
    overtime.create({
      employeeId: ann.id,
      requestDayOfOvertime: DAY,
      startOvertime: at(from).toISOString(),
      endOvertime: at(to).toISOString(),
      description: "Month end",
      ...extra,
    });
  const approve = (request, extra = {}) => overtime.approve(request.id, { managerId: boss.id, ...extra });
  const setNow = (time, day) => (current = at(time, day));
  const record = () => repos.attendanceRepository.findByEmployeeAndDate(ann.id, DAY);
  /** A day worked from 08:00 with an hour's lunch, timed out at `out`. */
  const work = async (out) => {
    setNow("08:00");
    await attendance.timeIn(ann.id);
    setNow("12:00");
    await attendance.lunchOut(ann.id);
    setNow("13:00");
    await attendance.lunchIn(ann.id);
    setNow(out);
    return attendance.timeOut(ann.id);
  };
  const pay = async () => (await payroll.report({ from: "2026-03-01", to: "2026-03-15" })).data.find((row) => row.employeeId === ann.id);

  return { ...repos, attendance, overtime, sent, boss, other, ann, ask, approve, setNow, record, work, pay };
}

// ---- requests ----

test("a new request is pending with no approver, whatever was sent, and the manager is told", async () => {
  const s = await setup();
  const request = await s.ask("17:00", "20:00", { approvedBy: s.ann.id, isApproved: "Approved" });

  assert.ok(request instanceof OvertimeRequest);
  assert.equal(request.approvedBy, null);
  assert.equal(request.isApproved, "Pending");
  assert.equal(request.dateOfRequest, DAY);
  assert.equal(s.sent.length, 1);
  assert.equal(s.sent[0].recipientEmployeeId, s.boss.id);
  assert.equal(s.sent[0].title, "New overtime request");
  assert.match(s.sent[0].body, /Ann Lee asks for overtime on 2026-03-02, 17:00 to 20:00\. Reason: Month end/);
});

test("overtime must end after it starts, on the requested day", async () => {
  const s = await setup();
  await assert.rejects(s.ask("20:00", "17:00"), /startOvertime must be before endOvertime/);
  await assert.rejects(s.ask("17:00", "17:00"), ValidationError);
  await assert.rejects(s.ask("17:00", "20:00", { requestDayOfOvertime: "2026-03-09" }), /must start on the requested day/);
});

test("an employee changes and cancels only their own pending request, and the manager is told of a cancellation", async () => {
  const s = await setup();
  const request = await s.ask();
  await assert.rejects(s.overtime.remove(request.id, s.other.id), NotFoundError);

  const changed = await s.overtime.update(request.id, s.ann.id, { endOvertime: at("19:00").toISOString() });
  assert.deepEqual([changed.endOvertime, changed.isApproved], [at("19:00"), "Pending"]);

  await s.overtime.remove(request.id, s.ann.id);
  assert.equal(s.sent.at(-1).title, "Overtime request cancelled");
  assert.equal(s.sent.at(-1).recipientEmployeeId, s.boss.id);
  assert.equal((await s.overtime.listForEmployee(s.ann.id)).length, 0);

  const decided = await s.ask();
  await s.approve(decided);
  await assert.rejects(s.overtime.remove(decided.id, s.ann.id), InvalidStateError);
  await assert.rejects(s.overtime.update(decided.id, s.ann.id, {}), InvalidStateError);
});

test("only the employee's manager decides, once, and both are notified", async () => {
  const s = await setup();
  const request = await s.ask();
  await assert.rejects(s.overtime.approve(request.id, { managerId: s.other.id }), NotFoundError);
  await assert.rejects(s.overtime.decline(request.id, { managerId: s.ann.id }), NotFoundError);
  assert.equal((await s.overtime.listForManager(s.other.id)).length, 0);
  assert.equal((await s.overtime.listForManager(s.boss.id))[0].employeeName, "Ann Lee");

  s.sent.length = 0;
  const declined = await s.overtime.decline(request.id, { managerId: s.boss.id, notes: " Not this month " });
  assert.deepEqual([declined.isApproved, declined.approvedBy], ["Declined", s.boss.id]);
  assert.deepEqual(s.sent.map((m) => [m.recipientEmployeeId, m.title]), [
    [s.ann.id, "Overtime request declined"],
    [s.boss.id, "You declined an overtime request"],
  ]);
  await assert.rejects(s.approve(request), /already decided/);
});

test("notes are saved as feedback on the request, and only when given", async () => {
  const s = await setup();
  const withNotes = await s.ask("17:00", "18:00");
  const without = await s.ask("19:00", "20:00");
  const approved = await s.approve(withNotes, { notes: "Fine" });
  await s.approve(without);

  const [entry] = await s.overtimeRequestFeedbackRepository.findByRequestId(withNotes.id);
  assert.ok(entry instanceof OvertimeRequestFeedback);
  assert.deepEqual([entry.overtimeRequestId, entry.notes], [withNotes.id, "Fine"]);
  assert.equal(approved.feedback[0].notes, "Fine");
  assert.equal((await s.overtimeRequestFeedbackRepository.findByRequestId(without.id)).length, 0);

  await s.overtime.addFeedback(without.id, { managerId: s.boss.id, notes: "Added later" });
  assert.equal((await s.overtime.listForEmployee(s.ann.id)).find((r) => r.id === without.id).feedback[0].notes, "Added later");
});

// ---- the pay cap ----

test("without approval, a late time out is paid to an hour past the shift and never as overtime", async () => {
  const s = await setup();
  const record = await s.work("22:00");
  assert.deepEqual(record.timeOut, at("18:00"));
  assert.deepEqual(record.actualTimeOut, at("22:00"));
  assert.deepEqual([record.hoursWorked, record.overtimeHours], [9, 0]);
  assert.equal((await s.pay()).grossPay, 900);
});

test("a time out inside the hour of grace is paid as worked, with no overtime", async () => {
  const s = await setup();
  const record = await s.work("17:45");
  assert.deepEqual([record.hoursWorked, record.overtimeHours, record.actualTimeOut], [8.75, 0, null]);
});

test("a forgotten time out stops at the hour of grace, with that hour in ordinary pay only", async () => {
  const s = await setup();
  s.setNow("08:00");
  await s.attendance.timeIn(s.ann.id);
  s.setNow("18:00");
  assert.equal((await s.attendance.stopOverdue()).stopped, 1);
  const record = await s.record();
  assert.deepEqual([record.hoursWorked, record.overtimeHours], [10, 0]);
});

test("HR correcting the times lifts the cap, without creating overtime", async () => {
  const s = await setup();
  const record = await s.work("22:00");
  const corrected = await s.attendance.updateAttendance(record.id, { timeOut: at("22:00").toISOString() });
  assert.deepEqual([corrected.hoursWorked, corrected.overtimeHours, corrected.payableUntil], [13, 0, null]);
});

test("saving a record without changing its times keeps the cap", async () => {
  const s = await setup();
  const record = await s.work("17:30");
  const saved = await s.attendance.updateAttendance(record.id, { timeOut: at("17:30").toISOString() });
  assert.deepEqual(saved.payableUntil, at("18:00"));
});

// ---- approved overtime ----

test("approved overtime adds its exact hours, paid at the employee's own rate with the overtime premium", async () => {
  const s = await setup();
  const request = await s.ask("17:00", "19:30");
  await s.approve(request);
  const record = await s.work("19:30");

  assert.deepEqual([record.hoursWorked, record.overtimeHours, record.overtimeRate], [10.5, 2.5, 100]);
  assert.deepEqual(record.overtimeRequestIds, [request.id]);
  const row = await s.pay();
  assert.deepEqual([row.overtimeHours, row.basicPay, row.overtimePay, row.grossPay], [2.5, 1050, 62.5, 1112.5]);
});

test("approval after the day is worked updates that day's record", async () => {
  const s = await setup();
  await s.work("22:00"); // closed at 18:00, the cap
  const request = await s.ask("17:00", "20:00");
  await s.approve(request);
  const record = await s.record();
  assert.deepEqual([record.hoursWorked, record.overtimeHours], [11, 3]);
  assert.equal((await s.pay()).grossPay, 11 * 100 + 3 * 25);
});

test("the overtime rate is the assigned one even when the day was timed in at another", async () => {
  const s = await setup();
  await s.work("17:00");
  await s.salaryRateRepository.create({ employeeId: s.ann.id, hourlyRate: 200, effectiveFrom: DAY });
  await s.approve(await s.ask("17:00", "19:00"));
  const row = await s.pay();
  assert.deepEqual([row.basicPay, row.overtimePay], [8 * 100 + 2 * 200, 2 * 200 * 0.25]);
});

test("approving twice, or recalculating, adds the hours once", async () => {
  const s = await setup();
  await s.work("17:00");
  const request = await s.ask("17:00", "19:00");

  const results = await Promise.allSettled([s.approve(request), s.approve(request)]);
  assert.deepEqual(results.map((result) => result.status).sort(), ["fulfilled", "rejected"]);
  await s.attendance.applyApprovedOvertime(s.ann.id, DAY);
  await s.attendance.applyApprovedOvertime(s.ann.id, DAY);
  const record = await s.record();
  assert.deepEqual([record.hoursWorked, record.overtimeHours], [10, 2]);
});

test("unapproved and declined overtime never counts", async () => {
  const s = await setup();
  await s.ask("17:00", "20:00"); // left pending
  await s.overtime.decline((await s.ask("17:00", "21:00")).id, { managerId: s.boss.id });
  const record = await s.work("20:00");
  assert.deepEqual([record.timeOut, record.hoursWorked, record.overtimeHours], [at("18:00"), 9, 0]);
});

test("the unapproved gap between the grace hour and later overtime is not paid", async () => {
  const s = await setup();
  await s.approve(await s.ask("19:00", "21:00"));
  const record = await s.work("21:00");
  assert.deepEqual([record.hoursWorked, record.overtimeHours], [11, 2]); // 8 + the grace hour + 2
});

test("a forgotten time out with approved overtime stops at the end of the overtime", async () => {
  const s = await setup();
  await s.approve(await s.ask("17:00", "20:00"));
  s.setNow("08:00");
  await s.attendance.timeIn(s.ann.id);
  s.setNow("19:59");
  assert.equal((await s.attendance.stopOverdue()).stopped, 0);
  s.setNow("09:00", "2026-03-03");
  assert.equal((await s.attendance.stopOverdue()).stopped, 1);
  const record = await s.record();
  assert.deepEqual([record.timeOut, record.overtimeHours], [at("20:00"), 3]);
});

test("overlapping approved requests are not counted twice", () => {
  const request = (from, to) => ({ startOvertime: at(from), endOvertime: at(to) });
  const totals = payableTotals(
    { timeIn: at("08:00"), timeOut: at("17:00"), payableUntil: at("18:00") },
    [request("17:00", "19:00"), request("18:00", "20:00")]
  );
  assert.deepEqual(totals, { hoursWorked: 12, overtimeHours: 3 });
});

test("overtime cannot be approved without an assigned hourly rate, even with a salary", async () => {
  const s = await setup({ rate: null });
  const request = await s.ask();
  await assert.rejects(s.approve(request), /no hourly rate on file for 2026-03-02/);
  assert.equal((await s.overtimeRequestRepository.findById(request.id)).isApproved, "Pending");
});

test("the validator wants an approved request, a positive duration, and the employee's own request and rate", () => {
  const validator = new OvertimeComputationValidator();
  const request = { employeeId: "e1", isApproved: "Approved", startOvertime: at("17:00"), endOvertime: at("19:00"), requestDayOfOvertime: DAY };
  const rate = { employeeId: "e1", hourlyRate: 120 };
  const check = (changes = {}) => () => validator.validate({ employeeId: "e1", request, rate, ...changes });

  assert.deepEqual(check()(), { hours: 2, hourlyRate: 120 });
  assert.throws(check({ request: { ...request, isApproved: "Pending" } }), /Only approved overtime/);
  assert.throws(check({ request: { ...request, isApproved: "Declined" } }), /Only approved overtime/);
  assert.throws(check({ request: { ...request, employeeId: "e2" } }), /not this employee's/);
  assert.throws(check({ request: { ...request, endOvertime: at("17:00") } }), /before endOvertime/);
  assert.throws(check({ rate: null }), /no hourly rate/);
  assert.throws(check({ rate: { employeeId: "e2", hourlyRate: 120 } }), /no hourly rate/);
  assert.throws(check({ rate: { employeeId: "e1", hourlyRate: 0 } }), /no hourly rate/);
});

// ---- managers and leave ----

test("a manager approves or rejects only their reports' leave, and is named as the approver", async () => {
  const s = await setup();
  const leaveTypeRepository = createInMemoryLeaveTypeRepository();
  const leaveBalanceRepository = new InMemoryLeaveBalanceRepository();
  const leave = createLeaveRequestUseCases({
    leaveRequestRepository: new InMemoryLeaveRequestRepository(),
    leaveApprovalRepository: new InMemoryLeaveApprovalRepository(),
    leaveBalanceRepository,
    employeeRepository: s.employeeRepository,
    leaveTypeRepository,
    administratorRepository: { findById: async () => null },
  });
  const type = await leaveTypeRepository.create({ name: "Vacation", isPaid: false });
  await leaveBalanceRepository.create({ employeeId: s.ann.id, leaveTypeId: type.id, maxLeaves: 5, availableLeaves: 5 });
  const file = (day) => leave.fileLeave({ employeeId: s.ann.id, leaveTypeId: type.id, startDate: day, endDate: day });
  const first = await file("2026-03-03");

  const by = (id) => ({ approverId: id, approverType: "manager" });
  await assert.rejects(leave.approveLeave(first.id, by(s.other.id)), NotFoundError);
  await assert.rejects(leave.rejectLeave(first.id, by(s.ann.id)), NotFoundError);
  await assert.rejects(leave.approveLeave(first.id, { approverId: s.boss.id }), /administrator does not exist/);

  const [listed] = await leave.listForManager(s.boss.id);
  assert.deepEqual([listed.employeeName, listed.leaveTypeName], ["Ann Lee", "Vacation"]);
  assert.equal((await leave.listForManager(s.other.id)).length, 0);

  assert.equal((await leave.approveLeave(first.id, by(s.boss.id))).status, "approved");
  assert.equal((await leave.rejectLeave((await file("2026-03-04")).id, by(s.boss.id))).status, "rejected");
  const mine = await leave.listForEmployeeWithDecisions(s.ann.id);
  assert.deepEqual(mine.map((request) => request.decision.decidedBy), ["Mia Lee", "Mia Lee"]);
});
