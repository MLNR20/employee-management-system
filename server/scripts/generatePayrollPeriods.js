// Creates the payroll periods (1st-15th and 16th-end of month) that are missing, once, then exits. The
// server already does this on its own (see src/infrastructure/jobs/payrollPeriodJob.js); this is for an
// outside scheduler such as cron, Render Cron Jobs or Windows Task Scheduler. Safe to run again.
// Run from the server folder:
//   MONGO_URI=mongodb://... npm run job:payroll-periods
import mongoose from "mongoose";
import config from "../src/infrastructure/config/config.js";
import { createPayrollPeriodUseCases } from "../src/application/payroll/periodUseCases.js";
import { MongoPayrollPeriodRepository } from "../src/infrastructure/persistence/mongo/MongoPayrollPeriodRepository.js";
import { PayrollPeriodModel } from "../src/infrastructure/persistence/mongo/models/payrollPeriodModel.js";

if (!config.dbConnection) {
  console.error("Set MONGO_URI to the database to add payroll periods to.");
  process.exit(1);
}

try {
  await mongoose.connect(config.dbConnection);
  await PayrollPeriodModel.init(); // the unique index, before anything is written

  const { created } = await createPayrollPeriodUseCases({
    payrollPeriodRepository: new MongoPayrollPeriodRepository(),
    utcOffsetMinutes: config.WORK_UTC_OFFSET_MINUTES,
  }).ensurePeriods();
  console.log(`Payroll periods created: ${created}`);
} finally {
  await mongoose.disconnect();
}
