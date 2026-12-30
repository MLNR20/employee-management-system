import { MongoRepository, searchPattern } from "./MongoRepository.js";
import { Employee } from "../../../domain/employee/Employee.js";
import { DuplicateEmployeeError } from "../../../domain/errors.js";
import mongoose from "mongoose";
import { EmployeeModel } from "./models/employeeModel.js";
import { DepartmentModel } from "./models/departmentModel.js";
import { toBaseProps } from "./models/baseSchema.js";
import { GOVERNMENT_ID_FIELDS } from "../../../domain/employee/governmentIds.js";
import { RehireStatus } from "../../../domain/employee/separationRules.js";

const toEmployee = (doc) =>
  new Employee({
    ...toBaseProps(doc),
    employmentCode: doc.employmentCode ?? "",
    first_name: doc.first_name,
    last_name: doc.last_name,
    email: doc.email,
    position: doc.position,
    departmentId: doc.departmentId ? String(doc.departmentId) : null,
    department: doc.department,
    salary: doc.salary,
    hireDate: doc.hireDate,
    birthDate: doc.birthDate ?? "",
    sssNumber: doc.sssNumber,
    tinNumber: doc.tinNumber,
    philhealthNumber: doc.philhealthNumber,
    pagibigNumber: doc.pagibigNumber,
    managerId: doc.managerId ? String(doc.managerId) : null,
    employmentTypeId: doc.employmentTypeId ? String(doc.employmentTypeId) : null,
    rehireStatus: doc.rehireStatus ?? "",
    separation: doc.separation ?? null,
    separationHistory: doc.separationHistory ?? [],
  });

/** Sets each employee's `department` to the current name of the department it points at. */
const withDepartmentNames = async (employees) => {
  const ids = [...new Set(employees.map((employee) => employee.departmentId).filter(Boolean))];
  if (ids.length === 0) return employees;
  const departments = await DepartmentModel.find({ _id: { $in: ids } }).select("name").lean();
  const names = new Map(departments.map((department) => [String(department._id), department.name]));
  for (const employee of employees) {
    if (names.has(employee.departmentId)) employee.department = names.get(employee.departmentId);
  }
  return employees;
};

const withDepartmentName = async (employee) => (employee ? (await withDepartmentNames([employee]))[0] : employee);

/**
 * The employees whose department is called `name` (text or a pattern): those pointing at such a
 * department, and those not yet given an id that still carry the name itself.
 */
const inDepartmentNamed = async (name) => {
  const ids = await DepartmentModel.find({ name }).distinct("_id");
  return [{ departmentId: { $in: ids } }, { departmentId: null, department: name }];
};

export class MongoEmployeeRepository extends MongoRepository {
  constructor() {
    super({
      model: EmployeeModel,
      searchFields: ["employmentCode", "first_name", "last_name", "email", "position"],
      filterFields: ["position", "employmentTypeId"], // department is by name: see findPage
      toEntity: toEmployee,
      duplicateError: () => new DuplicateEmployeeError(),
    });
  }

  async findAll() {
    return withDepartmentNames(await super.findAll());
  }

  async findById(id) {
    return withDepartmentName(await super.findById(id));
  }

  async create(data) {
    return withDepartmentName(await super.create(data));
  }

  async update(id, data) {
    return withDepartmentName(await super.update(id, data));
  }

  /** `employmentTypeId` must be a real id: anything else matches no employee (and never reaches the query). */
  async findPage(request) {
    if (request.employmentTypeId !== undefined && !mongoose.isValidObjectId(request.employmentTypeId)) {
      return { items: [], total: 0 };
    }
    const scope = request.department ? { $and: [{ $or: await inDepartmentNamed(request.department) }] } : {};
    if (request.sortBy === "department") return this.#pageByDepartmentName(request, scope);

    const { items, total } = await super.findPage(request, scope);
    return { items: await withDepartmentNames(items), total };
  }

  async searchFilter(search) {
    const filter = await super.searchFilter(search);
    if (!filter.$or) return filter;
    return { $or: [...filter.$or, ...(await inDepartmentNamed(searchPattern(search)))] };
  }

  /** The names live in another collection, so the matching employees are ordered here and then cut to a page. */
  async #pageByDepartmentName(request, scope) {
    const { page, pageSize, sortDir = 1 } = request;
    const rows = await this.model
      .find(await this.pageFilter(request, scope))
      .select("departmentId department")
      .sort({ _id: 1 })
      .lean();
    const named = await withDepartmentNames(rows.map(toEmployee));
    named.sort((a, b) => (a.department ?? "").localeCompare(b.department ?? "") * sortDir);

    const ids = named.slice((page - 1) * pageSize, page * pageSize).map((employee) => employee.id);
    const docs = await this.model.find({ _id: { $in: ids } }).lean();
    const byId = new Map(docs.map((doc) => [String(doc._id), toEmployee(doc)]));
    return { items: await withDepartmentNames(ids.map((id) => byId.get(id))), total: rows.length };
  }

  async existsInDepartment(departmentId) {
    if (!mongoose.isValidObjectId(departmentId)) return false;
    return Boolean(await EmployeeModel.exists({ departmentId }));
  }

  async setPassword(id, passwordHash) {
    if (!mongoose.isValidObjectId(id)) return;
    // A new password ends the portal session.
    await EmployeeModel.updateOne({ _id: id }, { passwordHash, refreshTokenHash: null });
  }

  async setRefreshTokenHash(id, hash) {
    if (!mongoose.isValidObjectId(id)) return;
    await EmployeeModel.updateOne({ _id: id }, { refreshTokenHash: hash, previousRefreshTokenHash: null });
  }

  async rotateFromPreviousHash(id, previousHash, newHash, since) {
    if (!mongoose.isValidObjectId(id)) return false;
    // Only while a session is open, and only for the token replaced since `since`.
    const result = await EmployeeModel.updateOne(
      { _id: id, refreshTokenHash: { $ne: null }, previousRefreshTokenHash: previousHash, refreshRotatedAt: { $gte: since } },
      { refreshTokenHash: newHash }
    );
    return result.modifiedCount === 1;
  }

  async rotateRefreshTokenHash(id, expectedHash, newHash) {
    if (!mongoose.isValidObjectId(id)) return false;
    // Matching on the current hash makes the swap atomic: only one caller can win.
    const result = await EmployeeModel.updateOne(
      { _id: id, refreshTokenHash: expectedHash },
      { refreshTokenHash: newHash, previousRefreshTokenHash: expectedHash, refreshRotatedAt: new Date() }
    );
    return result.modifiedCount === 1;
  }

  async findByManagerId(managerId) {
    if (!mongoose.isValidObjectId(managerId)) return [];
    const docs = await EmployeeModel.find({ managerId }).sort({ first_name: 1, last_name: 1 }).lean();
    return withDepartmentNames(docs.map(toEmployee));
  }

  async existsWithManager(managerId) {
    if (!mongoose.isValidObjectId(managerId)) return false;
    return Boolean(await EmployeeModel.exists({ managerId }));
  }

  async findNonRehireableByGovernmentIds(ids) {
    const matches = GOVERNMENT_ID_FIELDS.filter((field) => ids[field]).map((field) => ({ [field]: ids[field] }));
    if (matches.length === 0) return [];
    const docs = await EmployeeModel.find({ rehireStatus: RehireStatus.NON_REHIREABLE, $or: matches }).lean();
    return withDepartmentNames(docs.map(toEmployee));
  }

  async findCredentialsByEmail(email) {
    const doc = await EmployeeModel.findOne({ email: String(email).trim().toLowerCase() })
      .select("+passwordHash")
      .lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      email: doc.email,
      first_name: doc.first_name,
      last_name: doc.last_name,
      isActive: doc.isActive !== false, // documents saved before the flag existed are active
      passwordHash: doc.passwordHash ?? "",
    };
  }
}
