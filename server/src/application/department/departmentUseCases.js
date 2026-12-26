import { createCrudUseCases } from "../shared/crudUseCases.js";
import { DepartmentInUseError } from "../../domain/errors.js";
import {
  assertValidDepartment,
  pickDepartmentFields,
} from "../../domain/department/departmentRules.js";

/**
 * @param {Object} deps
 * @param {import("../../domain/interfaces/DepartmentRepository").DepartmentRepository} deps.departmentRepository
 * @param {import("../../domain/interfaces/PositionRepository").PositionRepository} [deps.positionRepository]
 *   when given, a department with positions cannot be deleted
 * @param {{existsInDepartment: (departmentId: string) => Promise<boolean>}} [deps.employeeRepository]
 *   when given, a department with employees cannot be deleted
 */
export const createDepartmentUseCases = ({ departmentRepository, positionRepository, employeeRepository }) => {
  const crud = createCrudUseCases({
    repository: departmentRepository,
    entityName: "Department",
    validate: assertValidDepartment,
    pickFields: pickDepartmentFields,
  });

  return {
    listDepartments: crud.list,
    listDepartmentsPage: crud.listPage,
    getDepartment: crud.get,
    addDepartment: crud.add,
    updateDepartment: crud.update,
    async deleteDepartment(id) {
      if (await positionRepository?.existsForDepartment(id)) throw new DepartmentInUseError();
      if (await employeeRepository?.existsInDepartment(id)) {
        throw new DepartmentInUseError("This department has employees. Move them to another department first.");
      }
      return crud.remove(id);
    },
  };
};
