// Creates the departments the employee forms offer (Finance and Accounting, Human Resources, ...).
// Safe to run again: a department whose name or code already exists is left alone. Run from the server folder:
//   MONGO_URI=mongodb://... node scripts/seedDepartments.js
import mongoose from "mongoose";
import config from "../src/infrastructure/config/config.js";
import { DepartmentModel } from "../src/infrastructure/persistence/mongo/models/departmentModel.js";

if (!config.dbConnection) {
  console.error("Set MONGO_URI to the database to seed.");
  process.exit(1);
}

const DEPARTMENTS = [
  { name: "Finance and Accounting", code: "FIN", description: "Accounting, payroll and financial analysis" },
  { name: "Human Resources", code: "HR", description: "Recruitment, training and employee relations" },
  { name: "Information Technology", code: "IT", description: "IT support, networks and systems" },
  { name: "Management", code: "MGT", description: "Operations and project management" },
];

try {
  await mongoose.connect(config.dbConnection);

  let created = 0;
  for (const department of DEPARTMENTS) {
    const exists = await DepartmentModel.exists({
      $or: [{ name: department.name }, { code: department.code }],
    });
    if (exists) {
      console.log(`${department.name}: already existed`);
      continue;
    }
    await DepartmentModel.create(department);
    console.log(`${department.name} (${department.code}): created`);
    created++;
  }

  console.log(`Departments: ${DEPARTMENTS.length}, new: ${created}`);
} finally {
  await mongoose.disconnect();
}
