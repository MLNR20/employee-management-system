// Gives each employee the departmentId of the department their stored name refers to. Changes nothing
// unless --apply is given, and can be run again: an employee who already has an id is left alone.
// Names that match no department are listed, not guessed. Run from the server folder:
//   node scripts/assignDepartmentIds.js                          show what would change (MONGO_URI from .env)
//   node scripts/assignDepartmentIds.js --apply                  assign the ids
//   node scripts/assignDepartmentIds.js --remove-names --apply   afterwards, also drop the old stored names
import mongoose from "mongoose";
import config from "../src/infrastructure/config/config.js";
import { EmployeeModel } from "../src/infrastructure/persistence/mongo/models/employeeModel.js";
import { DepartmentModel } from "../src/infrastructure/persistence/mongo/models/departmentModel.js";
import { createDepartmentMatcher } from "../src/domain/department/matchDepartmentName.js";

if (!config.dbConnection) {
  console.error("Set MONGO_URI to the database to update.");
  process.exit(1);
}

const apply = process.argv.includes("--apply");
const removeNames = process.argv.includes("--remove-names");

try {
  await mongoose.connect(config.dbConnection, { autoIndex: false });
  console.log(`Database: ${mongoose.connection.name}${apply ? "" : "  (preview: nothing will be changed)"}`);

  const departments = await DepartmentModel.find().select("name").lean();
  const match = createDepartmentMatcher(departments);
  // The raw collection, so that soft-deleted employees are moved across too.
  const employees = EmployeeModel.collection;
  const all = await employees.find({}, { projection: { department: 1, departmentId: 1 } }).toArray();

  const assigned = new Map(); // "stored name -> department" => how many
  const unmatched = new Map(); // stored name => how many
  const updates = [];
  for (const employee of all) {
    if (employee.departmentId) continue;
    const department = match(employee.department);
    if (!department) {
      const name = employee.department || "(no name)";
      unmatched.set(name, (unmatched.get(name) ?? 0) + 1);
      continue;
    }
    const label = `"${employee.department}" -> ${department.name}`;
    assigned.set(label, (assigned.get(label) ?? 0) + 1);
    updates.push({ updateOne: { filter: { _id: employee._id, departmentId: null }, update: { $set: { departmentId: department._id } } } });
  }

  const done = all.filter((employee) => employee.departmentId).length;
  console.log(`Departments: ${departments.length}. Employees: ${all.length}, already with an id: ${done}, to assign: ${updates.length}`);
  for (const [label, count] of [...assigned].sort()) console.log(`  ${count}  ${label}`);
  for (const [name, count] of [...unmatched].sort()) console.log(`  ${count}  NOT MATCHED, left as is: ${name}`);

  if (apply && updates.length) {
    const result = await employees.bulkWrite(updates);
    console.log(`Assigned: ${result.modifiedCount}`);
  }

  if (removeNames) {
    // Only where the id points at a department that exists, so no name is lost without a replacement.
    const filter = { departmentId: { $in: departments.map((d) => d._id) }, department: { $exists: true } };
    console.log(`Stored names that can be removed: ${await employees.countDocuments(filter)}`);
    if (apply) console.log(`Removed: ${(await employees.updateMany(filter, { $unset: { department: "" } })).modifiedCount}`);
  }
} finally {
  await mongoose.disconnect();
}
