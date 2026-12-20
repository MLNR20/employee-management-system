// Creates the four standard departments (Finance and Accounting, Human Resources, ...) and their positions.
// Safe to run again: what already exists is left alone. Run from the server folder:
//   MONGO_URI=mongodb://... node scripts/seedDepartments.js
import mongoose from "mongoose";
import config from "../src/infrastructure/config/config.js";
import { STANDARD_DEPARTMENTS, ensureStandardDepartments } from "./standardDepartments.js";

if (!config.dbConnection) {
  console.error("Set MONGO_URI to the database to seed.");
  process.exit(1);
}

try {
  await mongoose.connect(config.dbConnection);

  const { departments, positions } = await ensureStandardDepartments();

  console.log(`Departments: ${STANDARD_DEPARTMENTS.length}, new: ${departments}; new positions: ${positions}`);
} finally {
  await mongoose.disconnect();
}
