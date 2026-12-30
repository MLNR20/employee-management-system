// The made-up time records that keep a demo's dashboard from looking empty.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAttendanceUseCases } from "../src/application/attendance/attendanceUseCases.js";
import { createSampleAttendance } from "../src/application/attendance/sampleAttendanceUseCase.js";
import {
  InMemoryAttendanceRepository,
  InMemoryHolidayRepository,
  InMemoryLeaveRequestRepository,
  InMemorySalaryRateRepository,
  createInMemoryEmployeeRepository,
} from "./fakes.js";

const UTC_PLUS_8 = 480;

/** Wednesday 4 March 2026, at `time` in the workplace (UTC+8). */
const setup = async (time = "18:00") => {
  const employeeRepository = createInMemoryEmployeeRepository();
  const attendanceRepository = new InMemoryAttendanceRepository();
  const leaveRequestRepository = new InMemoryLeaveRequestRepository();
  const holidayRepository = new InMemoryHolidayRepository();
  const salaryRateRepository = new InMemorySalaryRateRepository();
  const now = () => new Date(`2026-03-04T${time}:00+08:00`);
  const attendanceUseCases = createAttendanceUseCases({
    attendanceRepository,
    employeeRepository,
    salaryRateRepository,
    holidayRepository,
    utcOffsetMinutes: UTC_PLUS_8,
    now,
  });
  const add = createSampleAttendance({
    attendanceUseCases,
    employeeRepository,
    attendanceRepository,
    leaveRequestRepository,
    holidayRepository,
    salaryRateRepository,
    utcOffsetMinutes: UTC_PLUS_8,
    now,
  });
  const hire = (name, extra = {}) =>
    employeeRepository.create({ first_name: name, last_name: "Lee", email: `${name}@example.com`, salary: 17600, ...extra });
  const stored = () => attendanceRepository.findBetween("0000", "9999");

  return { add, hire, stored, attendanceUseCases, leaveRequestRepository, holidayRepository };
};

const counts = (report) => report.dates.map(({ date, records }) => [date, records]);

test("a preview says what it would add and writes nothing", async () => {
  const { add, hire, stored } = await setup();
  await hire("ann");

  const report = await add({ days: 7 });

  // 26 February to 4 March: the weekend of 28 February and 1 March is left out.
  assert.deepEqual(counts(report), [
    ["2026-02-26", 1],
    ["2026-02-27", 1],
    ["2026-03-02", 1],
    ["2026-03-03", 1],
    ["2026-03-04", 1],
  ]);
  assert.deepEqual(await stored(), []);
});

test("applying adds full days, and a second run adds nothing", async () => {
  const { add, hire, stored } = await setup();
  await hire("ann");

  await add({ days: 7, apply: true });

  const records = await stored();
  assert.equal(records.length, 5);
  for (const record of records) {
    assert.ok(record.timeIn && record.lunchOut && record.lunchIn && record.timeOut);
    assert.equal(record.hourlyRate, 100);
    assert.ok(record.hoursWorked > 7 && record.hoursWorked < 9.5, `${record.hoursWorked} hours`);
  }
  assert.deepEqual((await add({ days: 7, apply: true })).dates, []);
  assert.equal((await stored()).length, 5);
});

test("existing records, holidays, leave, hire dates and missing pay rates are respected", async () => {
  const { add, hire, stored, attendanceUseCases, leaveRequestRepository, holidayRepository } = await setup();
  const ann = await hire("ann");
  await hire("new", { hireDate: new Date("2026-03-04T00:00:00.000Z") });
  await hire("unpaid", { salary: undefined });
  await hire("left", { isActive: false });
  await holidayRepository.create({ date: "2026-03-02", name: "Holiday", type: "special" });
  await leaveRequestRepository.create({
    employeeId: ann.id,
    status: "approved",
    startDate: new Date("2026-03-03T00:00:00.000Z"),
    endDate: new Date("2026-03-03T00:00:00.000Z"),
  });
  const own = await attendanceUseCases.addAttendance({
    employeeId: ann.id,
    date: "2026-02-27",
    timeIn: new Date("2026-02-27T09:30:00+08:00"),
  });

  const report = await add({ days: 7, apply: true });

  assert.deepEqual(counts(report), [
    ["2026-02-26", 1],
    ["2026-03-04", 2],
  ]);
  assert.equal(report.noRate, 1);
  const kept = (await stored()).find((record) => record.id === own.id);
  assert.equal(kept.timeOut, own.timeOut);
});

test("today only has the times that have already passed", async () => {
  const early = await setup("06:00");
  await early.hire("ann");
  assert.deepEqual(counts(await early.add({ days: 1, apply: true })), []);

  const midMorning = await setup("10:00");
  await midMorning.hire("ann");
  await midMorning.add({ days: 1, apply: true });
  const [record] = await midMorning.stored();
  assert.ok(record.timeIn);
  assert.ok(!record.lunchOut && !record.timeOut);
});

test("about one day in twenty is late, and not always the same people", async () => {
  const { add, hire, stored } = await setup();
  for (let i = 0; i < 100; i++) await hire(`person${i}`);

  await add({ days: 30, apply: true });

  const records = await stored();
  // 08:10 in the workplace is the end of the usual grace period.
  const late = records.filter((record) => new Date(record.timeIn) > new Date(`${record.date}T08:10:00+08:00`));
  const share = late.length / records.length;
  assert.ok(share > 0.02 && share < 0.09, `${late.length} of ${records.length} late`);
  const perPerson = new Map();
  for (const { employeeId } of late) perPerson.set(employeeId, (perPerson.get(employeeId) ?? 0) + 1);
  assert.ok(Math.max(...perPerson.values()) <= 7, "one person is late far too often");
});

test("the number of days is limited", async () => {
  const { add } = await setup();
  for (const days of [0, 91, 1.5, NaN]) await assert.rejects(() => add({ days }), RangeError);
});
