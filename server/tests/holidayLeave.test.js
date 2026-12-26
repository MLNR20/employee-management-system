// Philippine holidays are not leave days: filing or approving leave over one is refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { HolidayLeaveValidator, manilaDay } from "../src/application/leave/HolidayLeaveValidator.js";
import { createPaidLeaveRecords } from "../src/application/leave/paidLeaveRecords.js";
import { createLeaveRequestUseCases } from "../src/application/leave/leaveRequestUseCases.js";
import { ValidationError } from "../src/domain/errors.js";
import {
  InMemoryAttendanceRepository,
  InMemoryHolidayRepository,
  InMemoryLeaveApprovalRepository,
  InMemoryLeaveBalanceRepository,
  InMemoryLeaveRequestRepository,
  createInMemoryEmployeeRepository,
  createInMemoryLeaveTypeRepository,
} from "./fakes.js";

const ADMIN = "000000000000000000000b01";

const holidaysOf = async () => {
  const holidayRepository = new InMemoryHolidayRepository();
  await holidayRepository.create({ date: "2026-12-24", name: "Christmas Eve", type: "special" });
  await holidayRepository.create({ date: "2026-12-25", name: "Christmas Day" });
  return holidayRepository;
};

async function setup() {
  const holidayRepository = await holidaysOf();
  const employeeRepository = createInMemoryEmployeeRepository();
  const leaveTypeRepository = createInMemoryLeaveTypeRepository();
  const leaveBalanceRepository = new InMemoryLeaveBalanceRepository();
  const leave = createLeaveRequestUseCases({
    leaveRequestRepository: new InMemoryLeaveRequestRepository(),
    leaveApprovalRepository: new InMemoryLeaveApprovalRepository(),
    leaveBalanceRepository,
    employeeRepository,
    leaveTypeRepository,
    administratorRepository: { findById: async () => ({ id: ADMIN }) },
    holidayRepository,
  });
  const employee = await employeeRepository.create({ first_name: "Ann", last_name: "Lee", email: "ann@x.test" });
  const type = await leaveTypeRepository.create({ name: "Vacation", isPaid: true });
  await leaveBalanceRepository.create({ employeeId: employee.id, leaveTypeId: type.id, maxLeaves: 15, availableLeaves: 15 });
  const file = (startDate, endDate = startDate) =>
    leave.fileLeave({ employeeId: employee.id, leaveTypeId: type.id, startDate, endDate });
  const balance = async () => (await leaveBalanceRepository.findByEmployeeId(employee.id))[0].availableLeaves;
  return { leave, file, balance, holidayRepository, employee };
}

test("a single day of leave on a holiday is refused, naming it", async () => {
  const { file } = await setup();
  await assert.rejects(file("2026-12-25"), (error) => {
    assert.ok(error instanceof ValidationError);
    assert.equal(error.message, "Leave cannot be filed on a holiday: 2026-12-25 (Christmas Day)");
    return true;
  });
});

test("a range that takes in holidays is refused, naming each one", async () => {
  const { file, leave } = await setup();
  await assert.rejects(file("2026-12-21", "2026-12-25"), /2026-12-24 \(Christmas Eve\), 2026-12-25 \(Christmas Day\)$/);
  assert.equal((await leave.listLeaveRequests()).length, 0);
});

test("the days right beside a holiday can be filed", async () => {
  const { file } = await setup();
  assert.equal((await file("2026-12-21", "2026-12-23")).days, 3);
});

test("approval is refused when a holiday was declared after filing", async () => {
  const { file, leave, balance, holidayRepository } = await setup();
  const request = await file("2026-12-22", "2026-12-23");
  await holidayRepository.create({ date: "2026-12-23", name: "Declared late" });

  await assert.rejects(leave.approveLeave(request.id, { approverId: ADMIN }), /2026-12-23 \(Declared late\)/);
  assert.equal(await balance(), 15);
  assert.equal((await leave.getLeaveRequest(request.id)).status, "pending");
});

test("dates are read as calendar days in Asia/Manila, whatever the time of day", async () => {
  // Manila is 8 hours ahead of UTC: 16:00 UTC is already the next day there.
  assert.equal(manilaDay(new Date("2026-12-24T15:59:59Z")), "2026-12-24");
  assert.equal(manilaDay(new Date("2026-12-24T16:00:00Z")), "2026-12-25");
  assert.equal(manilaDay(new Date("2026-12-25T00:00:00Z")), "2026-12-25", "how leave dates are stored");
  assert.equal(manilaDay("2026-12-25"), "2026-12-25");

  const validator = new HolidayLeaveValidator(await holidaysOf());
  const check = (at) => validator.validate({ dateFrom: new Date(at), dateTo: new Date(at) });
  await check("2026-12-23T15:59:59Z"); // still the 23rd in Manila
  await assert.rejects(check("2026-12-23T16:00:00Z"), /Christmas Eve/);
  await assert.rejects(check("2026-12-25T15:59:59Z"), /Christmas Day/);
  await check("2026-12-25T16:00:00Z"); // the 26th
});

test("an inactive holiday does not count", async () => {
  const holidayRepository = new InMemoryHolidayRepository();
  await holidayRepository.create({ date: "2026-12-25", name: "Switched off", isActive: false });
  await new HolidayLeaveValidator(holidayRepository).validate({ dateFrom: "2026-12-25", dateTo: "2026-12-25" });
});

test("holidays are left out of the counted leave days", async () => {
  const validator = new HolidayLeaveValidator(await holidaysOf());
  assert.equal(await validator.countLeaveDays("2026-12-21", "2026-12-25"), 3);
  assert.equal(await validator.countLeaveDays("2026-12-24", "2026-12-25"), 0);
  assert.equal(await validator.countLeaveDays("2026-12-21", "2026-12-23"), 3);
});

test("a holiday gets no paid leave day", async () => {
  const create = createPaidLeaveRecords({
    attendanceRepository: new InMemoryAttendanceRepository(),
    holidayRepository: await holidaysOf(),
    resolveHourlyRate: async () => 100,
  });
  const records = await create(
    { id: "leave-1", startDate: new Date("2026-12-23"), endDate: new Date("2026-12-28") },
    { id: "employee-1" }
  );
  assert.deepEqual(records.map((record) => record.date), ["2026-12-23", "2026-12-28"]);
});
