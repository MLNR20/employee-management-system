// Fills the holiday calendar with the Philippine holidays of 2026 and 2027. Safe to run again: a date that
// already has a holiday is left alone. Attendance already recorded on a new date is marked as a holiday.
// Run from the server folder:
//   node scripts/seedHolidays.js            (MONGO_URI comes from .env)
//
// Sources: Proclamations 1006 (2026) and 1427 (2027), and 1189 and 1264 for Eid'l Fitr and Eid'l Adha
// 2026. The 2027 Eid dates are not proclaimed yet: add them on the Holidays page when they are.
// Special working days (EDSA, 25 February) are paid like any other day, so they are not listed.
import mongoose from "mongoose";
import config from "../src/infrastructure/config/config.js";
import { createHolidayUseCases } from "../src/application/holiday/holidayUseCases.js";
import { MongoHolidayRepository } from "../src/infrastructure/persistence/mongo/MongoHolidayRepository.js";
import { MongoAttendanceRepository } from "../src/infrastructure/persistence/mongo/MongoAttendanceRepository.js";

if (!config.dbConnection) {
  console.error("Set MONGO_URI to the database to seed.");
  process.exit(1);
}

// [date, name, type]
const HOLIDAYS = [
  ["2026-01-01", "New Year's Day", "regular"],
  ["2026-02-17", "Chinese New Year", "special"],
  ["2026-03-20", "Eid'l Fitr", "regular"],
  ["2026-04-02", "Maundy Thursday", "regular"],
  ["2026-04-03", "Good Friday", "regular"],
  ["2026-04-04", "Black Saturday", "special"],
  ["2026-04-09", "Araw ng Kagitingan", "regular"],
  ["2026-05-01", "Labor Day", "regular"],
  ["2026-05-27", "Eid'l Adha", "regular"],
  ["2026-06-12", "Independence Day", "regular"],
  ["2026-08-21", "Ninoy Aquino Day", "special"],
  ["2026-08-31", "National Heroes Day", "regular"],
  ["2026-11-01", "All Saints' Day", "special"],
  ["2026-11-02", "All Souls' Day", "special"],
  ["2026-11-30", "Bonifacio Day", "regular"],
  ["2026-12-08", "Feast of the Immaculate Conception", "special"],
  ["2026-12-24", "Christmas Eve", "special"],
  ["2026-12-25", "Christmas Day", "regular"],
  ["2026-12-30", "Rizal Day", "regular"],
  ["2026-12-31", "Last Day of the Year", "special"],
  ["2027-01-01", "New Year's Day", "regular"],
  ["2027-02-06", "Chinese New Year", "special"],
  ["2027-03-25", "Maundy Thursday", "regular"],
  ["2027-03-26", "Good Friday", "regular"],
  ["2027-03-27", "Black Saturday", "special"],
  ["2027-04-09", "Araw ng Kagitingan", "regular"],
  ["2027-05-01", "Labor Day", "regular"],
  ["2027-06-12", "Independence Day", "regular"],
  ["2027-08-21", "Ninoy Aquino Day", "special"],
  ["2027-08-30", "National Heroes Day", "regular"],
  ["2027-11-01", "All Saints' Day", "special"],
  ["2027-11-02", "All Souls' Day", "special"],
  ["2027-11-30", "Bonifacio Day", "regular"],
  ["2027-12-08", "Feast of the Immaculate Conception", "special"],
  ["2027-12-24", "Christmas Eve", "special"],
  ["2027-12-25", "Christmas Day", "regular"],
  ["2027-12-30", "Rizal Day", "regular"],
  ["2027-12-31", "Last Day of the Year", "special"],
];

try {
  await mongoose.connect(config.dbConnection);

  const holidayRepository = new MongoHolidayRepository();
  const { addHoliday } = createHolidayUseCases({ holidayRepository, attendanceRepository: new MongoAttendanceRepository() });
  const taken = new Set((await holidayRepository.findAll()).map((holiday) => holiday.date));

  let created = 0;
  for (const [date, name, type] of HOLIDAYS) {
    if (taken.has(date)) {
      console.log(`${date}: already had a holiday`);
      continue;
    }
    await addHoliday({ date, name, type });
    created++;
  }

  console.log(`Holidays: ${HOLIDAYS.length}, new: ${created}`);
} finally {
  await mongoose.disconnect();
}
