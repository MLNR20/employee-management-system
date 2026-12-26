// Department names are looked up from another collection, which the in-memory fakes cannot show. Skipped
// unless MONGO_TEST_URI is set (see mongoSoftDelete.test.js); uses its own database beside that one.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoEmployeeRepository } from "../src/infrastructure/persistence/mongo/MongoEmployeeRepository.js";
import { MongoDepartmentRepository } from "../src/infrastructure/persistence/mongo/MongoDepartmentRepository.js";

const uri = process.env.MONGO_TEST_URI;
const skip = uri ? false : "set MONGO_TEST_URI to run";
let ownsDatabase = false;

before(async () => {
  if (skip) return;
  const url = new URL(uri);
  assert.match(url.pathname.slice(1), /^ems_test_\w+$/, "MONGO_TEST_URI must name a database starting with ems_test_");
  url.pathname += "_departments";
  // autoCreate off: a model still being set up must not bring back a collection after the database is dropped
  await mongoose.connect(url.href, { autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 5000 });
  assert.equal((await mongoose.connection.db.listCollections().toArray()).length, 0, "the test database must start empty");
  ownsDatabase = true;
});

after(async () => {
  if (ownsDatabase) await mongoose.connection.db.dropDatabase();
  if (!skip) await mongoose.disconnect();
});

test("employees show their department's current name, and can be found and sorted by it", { skip }, async () => {
  const departments = new MongoDepartmentRepository();
  const employees = new MongoEmployeeRepository();
  const it = await departments.create({ name: "IT", code: "IT" });
  const sales = await departments.create({ name: "Sales", code: "SAL" });
  const person = (first_name, extra) => ({ first_name, last_name: "Lee", email: `${first_name}@x.com`, position: "Dev", ...extra });

  const ann = await employees.create(person("Ann", { departmentId: sales.id }));
  await employees.create(person("Ben", { departmentId: it.id }));
  // A record the migration has not matched keeps showing the name it was stored with.
  await employees.create(person("Cal", { department: "Legacy" }));
  assert.equal(ann.department, "Sales");

  await departments.update(it.id, { name: "Technology" });
  const page = async (request) =>
    (await employees.findPage({ page: 1, pageSize: 10, ...request })).items.map((e) => `${e.first_name} ${e.department}`);

  assert.deepEqual(await page({ department: "Technology" }), ["Ben Technology"]);
  assert.deepEqual(await page({ department: "IT" }), []);
  assert.deepEqual(await page({ department: "Legacy" }), ["Cal Legacy"]);
  assert.deepEqual(await page({ search: "techno" }), ["Ben Technology"]);
  assert.deepEqual(await page({ search: "ann" }), ["Ann Sales"]);
  assert.deepEqual(await page({ sortBy: "department", sortDir: 1 }), ["Cal Legacy", "Ann Sales", "Ben Technology"]);
  assert.deepEqual(await page({ sortBy: "department", sortDir: -1, pageSize: 2 }), ["Ben Technology", "Ann Sales"]);
  assert.equal((await employees.findById(ann.id)).department, "Sales");
  assert.equal(await employees.existsInDepartment(sales.id), true);
});
