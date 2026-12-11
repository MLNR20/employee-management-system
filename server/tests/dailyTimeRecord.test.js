// The daily time record figures: holiday, overtime, night work, lunch and overbreak.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDayDetails, isNightShift } from "../src/domain/attendance/hourComputationService.js";
import { createAttendanceUseCases } from "../src/application/attendance/attendanceUseCases.js";
import { WorkShift } from "../src/domain/shift/WorkShift.js";
import { Holiday } from "../src/domain/holiday/Holiday.js";
import { createHolidayUseCases } from "../src/application/holiday/holidayUseCases.js";
import {
  InMemoryAttendanceRepository,
  InMemoryHolidayRepository,
  InMemoryPunchRepository,
  createInMemoryEmployeeRepository,
} from "./fakes.js";

const PH = 480; // UTC+8
/** A moment given on the workplace clock. */
const at = (day, time) => new Date(`${day}T${time}:00+08:00`);
const shift = (props) => new WorkShift({ name: "Day", startTime: "08:00", endTime: "17:00", ...props });
const details = (times, context) =>
  computeDayDetails({ date: "2026-11-02", ...times }, { utcOffsetMinutes: PH, ...context });

test("lunch, overbreak and a whole hour of overtime for each full hour past the shift end", () => {
  const result = details(
    {
      timeIn: at("2026-11-02", "08:00"),
      lunchOut: at("2026-11-02", "12:00"),
      lunchIn: at("2026-11-02", "13:20"),
      timeOut: at("2026-11-02", "19:10"), // the shift ends at 17:00: two full hours past it
    },
    { shift: shift() }
  );
  assert.deepEqual(result, {
    isHoliday: false,
    overtimeHours: 2,
    nightHours: 0,
    nightDifferential: false,
    lunchTime: 80,
    overbreak: 20,
  });
});

test("night hours count the work between 10 PM and 6 AM, less lunch", () => {
  const overnight = details(
    {
      timeIn: at("2026-11-02", "21:00"),
      lunchOut: at("2026-11-03", "00:00"),
      lunchIn: at("2026-11-03", "01:00"),
      timeOut: at("2026-11-03", "06:30"),
    },
    { shift: shift({ startTime: "21:00", endTime: "06:00" }) }
  );
  assert.equal(overnight.nightHours, 7); // 10 PM to midnight and 1 to 6 AM
  assert.equal(overnight.nightDifferential, true);
  assert.equal(overnight.overbreak, 0);

  const earlyStart = details({ timeIn: at("2026-11-02", "04:00"), timeOut: at("2026-11-02", "12:00") });
  assert.equal(earlyStart.nightHours, 2);
});

test("overtime counts only from the scheduled end, even for a late time in", () => {
  const overtime = (timeIn, timeOut, props) =>
    details({ timeIn: at("2026-11-02", timeIn), timeOut: at("2026-11-02", timeOut) }, { shift: shift(props) }).overtimeHours;

  assert.equal(overtime("08:00", "17:59"), 0);
  assert.equal(overtime("08:00", "18:00"), 1);
  assert.equal(overtime("06:00", "17:00"), 0, "an early time in is not overtime");
  assert.equal(overtime("10:00", "20:00"), 3, "late in, still counted from 17:00");

  // Timing in after midnight for the 10 PM shift that began the evening before.
  const night = shift({ startTime: "22:00", endTime: "06:00" });
  const late = computeDayDetails(
    { date: "2026-11-03", timeIn: at("2026-11-03", "00:30"), timeOut: at("2026-11-03", "08:00") },
    { shift: night, utcOffsetMinutes: PH }
  );
  assert.equal(late.overtimeHours, 2);

  assert.equal(details({ timeIn: at("2026-11-02", "08:00"), timeOut: at("2026-11-02", "22:00") }).overtimeHours, 0, "no shift");
});

test("anyone on a night shift gets the night differential from time in", () => {
  const night = shift({ startTime: "22:00", endTime: "06:00" });
  assert.equal(isNightShift(night), true);
  assert.equal(isNightShift(shift({ startTime: "14:00", endTime: "23:00" })), true);
  assert.equal(isNightShift(shift()), false);

  const justIn = details({ timeIn: at("2026-11-02", "21:00") }, { shift: night });
  assert.equal(justIn.nightDifferential, true);
  assert.equal(justIn.nightHours, 0);
});

test("a split shift's gap is not overbreak, and a rest day is all overtime", () => {
  const split = shift({ endTime: "12:00", isSplitShift: true, splitStartTime: "16:00", splitEndTime: "20:00" });
  const times = {
    timeIn: at("2026-11-02", "08:00"),
    lunchOut: at("2026-11-02", "12:00"),
    lunchIn: at("2026-11-02", "16:00"),
    timeOut: at("2026-11-02", "20:00"),
  };
  assert.equal(details(times, { shift: split }).overbreak, 0);

  const sunday = computeDayDetails(
    { date: "2026-11-01", timeIn: at("2026-11-01", "08:00"), timeOut: at("2026-11-01", "11:00") },
    { shift: shift(), utcOffsetMinutes: PH }
  );
  assert.equal(sunday.overtimeHours, 3);
});

test("the figures are stored as the day goes, and cannot be set by hand", async () => {
  const employeeRepository = createInMemoryEmployeeRepository();
  const employee = await employeeRepository.create({
    first_name: "Ana",
    last_name: "Cruz",
    email: "ana@example.com",
    position: "Staff",
    department: "HR",
    salary: 17600,
  });
  const holidayRepository = new InMemoryHolidayRepository((props) => new Holiday(props), [["date"]], () => new Error());
  await holidayRepository.create({ date: "2026-11-02", name: "A holiday" });

  let clock = at("2026-11-02", "14:00");
  const punchRepository = new InMemoryPunchRepository();
  const useCases = createAttendanceUseCases({
    punchRepository,
    shiftLookup: { effectiveShift: async () => shift({ startTime: "14:00", endTime: "23:00" }) },
    attendanceRepository: new InMemoryAttendanceRepository(),
    employeeRepository,
    holidayRepository,
    utcOffsetMinutes: PH,
    now: () => clock,
  });

  const started = await useCases.timeIn(employee.id);
  assert.equal(started.isHoliday, true);
  assert.equal(started.overtimeHours, 0);

  clock = at("2026-11-02", "18:00");
  await useCases.lunchOut(employee.id);
  clock = at("2026-11-02", "19:30");
  const back = await useCases.lunchIn(employee.id);
  assert.deepEqual([back.lunchTime, back.overbreak], [90, 30]);

  clock = at("2026-11-03", "01:30");
  const done = await useCases.timeOut(employee.id);
  assert.deepEqual([done.nightHours, done.nightDifferential, done.overtimeHours], [3, true, 2]);
  const types = async () => (await useCases.listPunches(done.id)).filter((p) => p.isActive).map((p) => p.punchType);
  assert.deepEqual(await types(), ["ClockIn", "LunchStart", "LunchEnd", "ClockOut"]);

  const edited = await useCases.updateAttendance(done.id, {
    timeOut: at("2026-11-02", "21:30").toISOString(),
    overtimeHours: 99,
    isHoliday: false,
  });
  assert.deepEqual([edited.isHoliday, edited.overtimeHours, edited.nightHours], [true, 0, 0]);

  // The corrected time out replaces the old punch, which is kept but inactive.
  assert.equal((await useCases.listPunches(done.id)).length, 5);
  assert.deepEqual(await types(), ["ClockIn", "LunchStart", "LunchEnd", "ClockOut"]);

  await useCases.deleteAttendance(done.id);
  assert.equal((await punchRepository.findByAttendanceId(done.id)).length, 0);
});

test("attendance follows the holiday table when it changes", async () => {
  const attendanceRepository = new InMemoryAttendanceRepository();
  const holidayRepository = new InMemoryHolidayRepository((props) => new Holiday(props), [["date"]], () => new Error());
  const holidays = createHolidayUseCases({ holidayRepository, attendanceRepository });
  const record = await attendanceRepository.create({ employeeId: "e1", date: "2026-11-02" });

  const holiday = await holidays.addHoliday({ date: "2026-11-02", name: "Added later" });
  assert.equal((await attendanceRepository.findById(record.id)).isHoliday, true);

  await holidays.updateHoliday(holiday.id, { date: "2026-11-03" });
  assert.equal((await attendanceRepository.findById(record.id)).isHoliday, false);

  await holidays.updateHoliday(holiday.id, { date: "2026-11-02" });
  await holidays.deleteHoliday(holiday.id);
  assert.equal((await attendanceRepository.findById(record.id)).isHoliday, false);
});
