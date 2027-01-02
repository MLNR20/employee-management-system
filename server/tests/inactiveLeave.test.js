import { test } from "node:test";
import assert from "node:assert/strict";
import { createPayrollUseCases } from "../src/application/payroll/payrollUseCases.js";
import { createLeaveRequestUseCases } from "../src/application/leave/leaveRequestUseCases.js";
import {
  InMemoryAdministratorRepository,
  InMemoryAttendanceRepository,
  InMemorySalaryRateRepository,
  InMemoryLeaveApprovalRepository,
  InMemoryLeaveBalanceRepository,
  InMemoryLeaveRequestRepository,
  createInMemoryEmployeeRepository,
  createInMemoryLeaveTypeRepository,
} from "./fakes.js";

const setup = async () => {
  const repos = {
    leaveRequestRepository: new InMemoryLeaveRequestRepository(),
    leaveApprovalRepository: new InMemoryLeaveApprovalRepository(),
    leaveBalanceRepository: new InMemoryLeaveBalanceRepository(),
    employeeRepository: createInMemoryEmployeeRepository(),
    leaveTypeRepository: createInMemoryLeaveTypeRepository(),
    administratorRepository: new InMemoryAdministratorRepository(),
  };
  const leave = createLeaveRequestUseCases(repos);
  const admin = await repos.administratorRepository.create({ username: "hr", email: "hr@example.com" });
  const boss = await repos.employeeRepository.create({ first_name: "Bo", last_name: "Boss", email: "bo@example.com" });
  const type = await repos.leaveTypeRepository.create({ name: "Vacation", isPaid: false });

  const employeeWithRequest = async (first_name, startDate) => {
    const employee = await repos.employeeRepository.create({
      first_name,
      last_name: "Lee",
      email: `${first_name}@example.com`,
      managerId: boss.id,
    });
    await repos.leaveBalanceRepository.create({ employeeId: employee.id, leaveTypeId: type.id, maxLeaves: 10, availableLeaves: 10 });
    const request = await leave.fileLeave({ employeeId: employee.id, leaveTypeId: type.id, startDate, endDate: startDate });
    return { employee, request };
  };

  const active = await employeeWithRequest("Ann", "2027-03-01");
  const gone = await employeeWithRequest("Gil", "2027-03-02");
  await repos.employeeRepository.update(gone.employee.id, { isActive: false });
  return { repos, leave, admin, boss, active, gone };
};

test("a deactivated employee's leave cannot be approved, by an administrator or a manager", async () => {
  const { repos, leave, admin, boss, gone } = await setup();

  await assert.rejects(leave.approveLeave(gone.request.id, { approverId: admin.id }), /active employee/);
  await assert.rejects(leave.approveLeave(gone.request.id, { approverId: boss.id, approverType: "manager" }), /active employee/);

  assert.equal((await repos.leaveRequestRepository.findById(gone.request.id)).status, "pending");
});

test("an active employee's leave is still approved", async () => {
  const { leave, admin, active } = await setup();

  assert.equal((await leave.approveLeave(active.request.id, { approverId: admin.id })).status, "approved");
});

test("a deactivated employee's leave is left out of the lists but kept", async () => {
  const { leave, boss, active, gone } = await setup();
  const ids = (requests) => requests.map((request) => request.id);

  assert.deepEqual(ids(await leave.listLeaveRequests()), [active.request.id]);
  const page = await leave.listLeaveRequestsPage({});
  assert.deepEqual(ids(page.items), [active.request.id]);
  assert.equal(page.total, 1);
  assert.deepEqual(ids(await leave.listForManager(boss.id)), [active.request.id]);
  assert.deepEqual(ids(await leave.listForEmployee(gone.employee.id)), [gone.request.id]);
});

test("a deactivated employee cannot file leave", async () => {
  const { leave, gone } = await setup();

  await assert.rejects(
    leave.fileLeave({ employeeId: gone.employee.id, leaveTypeId: gone.request.leaveTypeId, startDate: "2027-03-08", endDate: "2027-03-08" }),
    /deactivated/
  );
});

test("the payroll lists active employees only, even when a deactivated one has time records", async () => {
  const { repos, active, gone } = await setup();
  const attendanceRepository = new InMemoryAttendanceRepository();
  for (const { employee } of [active, gone]) {
    await attendanceRepository.create({ employeeId: employee.id, date: "2027-03-01", hoursWorked: 8, hourlyRate: 100 });
  }
  const payroll = createPayrollUseCases({
    employeeRepository: repos.employeeRepository,
    attendanceRepository,
    salaryRateRepository: new InMemorySalaryRateRepository(),
  });

  const { data } = await payroll.report({ from: "2027-03-01", to: "2027-03-15" });

  const listed = data.map((line) => line.employeeId);
  assert.ok(listed.includes(active.employee.id));
  assert.ok(!listed.includes(gone.employee.id));
});
