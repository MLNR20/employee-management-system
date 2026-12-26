import { test } from "node:test";
import assert from "node:assert/strict";
import { createEmployeeUseCases } from "../src/application/employee/employeeUseCases.js";
import { createDepartmentUseCases } from "../src/application/department/departmentUseCases.js";
import { createDepartmentMatcher } from "../src/domain/department/matchDepartmentName.js";
import { DepartmentInUseError, ValidationError } from "../src/domain/errors.js";
import { createInMemoryDepartmentRepository, createInMemoryEmployeeRepository } from "./fakes.js";

const person = { first_name: "Ana", last_name: "Cruz", email: "ana@x.com", position: "Dev", salary: 1 };

const setup = async () => {
  const departmentRepository = createInMemoryDepartmentRepository();
  const employeeRepository = createInMemoryEmployeeRepository();
  const department = await departmentRepository.create({ name: "IT", code: "IT" });
  return {
    department,
    employees: createEmployeeUseCases({ employeeRepository, departmentRepository }),
    departments: createDepartmentUseCases({ departmentRepository, employeeRepository }),
  };
};

test("an employee is stored with the id of a department that exists, not its name", async () => {
  const { employees, department } = await setup();
  await assert.rejects(employees.addEmployee({ ...person, department: "IT" }), ValidationError);
  await assert.rejects(employees.addEmployee({ ...person, departmentId: "nowhere" }), /does not exist/);

  const added = await employees.addEmployee({ ...person, departmentId: department.id, department: "Typed by hand" });
  assert.equal(added.departmentId, department.id);
  assert.equal(added.department, undefined, "a name sent with the employee is ignored");
  await assert.rejects(employees.updateEmployee(added.id, { ...person, departmentId: "nowhere" }), /does not exist/);
});

test("a department with employees cannot be deleted", async () => {
  const { employees, departments, department } = await setup();
  await employees.addEmployee({ ...person, departmentId: department.id });
  await assert.rejects(departments.deleteDepartment(department.id), DepartmentInUseError);
});

test("a stored name is matched to one department, ignoring case and spaces, and never guessed", () => {
  const match = createDepartmentMatcher([
    { id: "1", name: "Information Technology" },
    { id: "2", name: "Sales" },
    { id: "3", name: "sales" },
  ]);
  assert.equal(match("  information technology ").id, "1");
  assert.equal(match("I.T."), null);
  assert.equal(match("Sales"), null, "two departments answer to it");
  assert.equal(match(""), null);
  assert.equal(match(undefined), null);
});
