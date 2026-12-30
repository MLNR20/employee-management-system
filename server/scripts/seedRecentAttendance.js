// Fills in made-up time records for the last 30 days up to now, so a demo's dashboard does not look empty.
// It only adds what is missing: existing records are never changed. Without --apply it writes nothing and only
// says what it would add. Run from the server folder:
//   node scripts/seedRecentAttendance.js                    (preview; MONGO_URI comes from .env)
//   node scripts/seedRecentAttendance.js --apply
//   node scripts/seedRecentAttendance.js --days=14 --apply  (1 to 90 days, today included)
// These are invented clock-ins that payroll will count: never run it on a database that holds real attendance.
import mongoose from "mongoose";
import config from "../src/infrastructure/config/config.js";
import { attendanceUseCases } from "../src/container.js";
import { createSampleAttendance, DEFAULT_SAMPLE_DAYS } from "../src/application/attendance/sampleAttendanceUseCase.js";
import { MongoAttendanceRepository } from "../src/infrastructure/persistence/mongo/MongoAttendanceRepository.js";
import { MongoEmployeeRepository } from "../src/infrastructure/persistence/mongo/MongoEmployeeRepository.js";
import { MongoHolidayRepository } from "../src/infrastructure/persistence/mongo/MongoHolidayRepository.js";
import { MongoLeaveRequestRepository } from "../src/infrastructure/persistence/mongo/MongoLeaveRepositories.js";
import { MongoSalaryRateRepository } from "../src/infrastructure/persistence/mongo/MongoSalaryRateRepository.js";

if (!config.dbConnection) {
  console.error("Set MONGO_URI to the database to seed.");
  process.exit(1);
}

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const daysArg = args.find((arg) => arg.startsWith("--days="));
const unknown = args.filter((arg) => arg !== "--apply" && arg !== daysArg);
if (unknown.length) {
  console.error(`Unknown option: ${unknown.join(" ")}. Use --apply and --days=N.`);
  process.exit(1);
}

try {
  await mongoose.connect(config.dbConnection);
  console.log(`Database: ${mongoose.connection.name} on ${mongoose.connection.host}`);

  const addSampleAttendance = createSampleAttendance({
    attendanceUseCases,
    employeeRepository: new MongoEmployeeRepository(),
    attendanceRepository: new MongoAttendanceRepository(),
    leaveRequestRepository: new MongoLeaveRequestRepository(),
    holidayRepository: new MongoHolidayRepository(),
    salaryRateRepository: new MongoSalaryRateRepository(),
    utcOffsetMinutes: config.WORK_UTC_OFFSET_MINUTES,
  });
  const report = await addSampleAttendance({ days: daysArg ? Number(daysArg.slice(7)) : DEFAULT_SAMPLE_DAYS, apply });

  for (const { date, records } of report.dates) console.log(`${date}: ${records} ${apply ? "added" : "to add"}`);
  const total = report.dates.reduce((sum, { records }) => sum + records, 0);
  console.log(`${report.from} to ${report.to}: ${total} records ${apply ? `added, ${report.late} of them late` : "to add"}`);
  if (report.noRate) console.log(`Skipped ${report.noRate} employees with no salary or hourly rate.`);
  if (!apply && total) console.log("Nothing was written. Run again with --apply to add them.");
} finally {
  await mongoose.disconnect();
}
