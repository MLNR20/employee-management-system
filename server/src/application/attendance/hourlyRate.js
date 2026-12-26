import { ValidationError } from "../../domain/errors.js";
import { hourlyRateFromSalary } from "../../domain/attendance/attendanceRules.js";

/**
 * The rate for a working day. Only HR sets rates (see salaryRateUseCases): it is the one HR assigned for
 * that day, else one worked out from the employee's monthly salary.
 *
 * @param {import("../../domain/interfaces/SalaryRateRepository").SalaryRateRepository} [salaryRateRepository]
 */
export const createHourlyRateResolver = (salaryRateRepository) => async (employee, day) => {
  const assigned = salaryRateRepository ? await salaryRateRepository.findEffective(employee.id, day) : null;
  if (assigned) return assigned.hourlyRate;

  const derived = hourlyRateFromSalary(employee.salary);
  if (derived === null) {
    throw new ValidationError("This employee has no hourly rate yet. HR must assign one first.");
  }
  return derived;
};
