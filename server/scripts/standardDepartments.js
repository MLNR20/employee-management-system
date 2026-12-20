// The four standard departments with their positions, shared by the seed scripts so that a sample employee
// never gets a department or position that is missing from the lists the filters offer.
import { DepartmentModel } from "../src/infrastructure/persistence/mongo/models/departmentModel.js";
import { PositionModel } from "../src/infrastructure/persistence/mongo/models/positionModel.js";

export const STANDARD_DEPARTMENTS = [
  {
    name: "Finance and Accounting",
    code: "FIN",
    description: "Accounting, payroll and financial analysis",
    positions: ["Accountant", "Financial Analyst", "Payroll Specialist"],
    salary: [28000, 55000],
  },
  {
    name: "Human Resources",
    code: "HR",
    description: "Recruitment, training and employee relations",
    positions: ["HR Manager", "Recruitment Specialist", "Training Coordinator"],
    salary: [26000, 60000],
  },
  {
    name: "Information Technology",
    code: "IT",
    description: "IT support, networks and systems",
    positions: ["IT Support Specialist", "Network Administrator", "Systems Analyst"],
    salary: [30000, 75000],
  },
  {
    name: "Management",
    code: "MGT",
    description: "Operations and project management",
    positions: ["Operations Manager", "Project Manager", "Executive Assistant"],
    salary: [32000, 90000],
  },
];

/**
 * Adds the standard departments and positions that are missing; what already exists is left alone.
 * A department whose code another one has taken cannot be added: its name is returned in `skipped`.
 */
export async function ensureStandardDepartments() {
  const result = { departments: 0, positions: 0, skipped: [] };

  for (const { name, code, description, positions } of STANDARD_DEPARTMENTS) {
    let department = await DepartmentModel.findOne({ name });
    if (!department) {
      if (await DepartmentModel.exists({ code })) {
        console.warn(`${name}: skipped, another department already has the code ${code}`);
        result.skipped.push(name);
        continue;
      }
      department = await DepartmentModel.create({ name, code, description });
      result.departments++;
    }
    for (const position of positions) {
      if (await PositionModel.exists({ departmentId: department._id, name: position })) continue;
      await PositionModel.create({ name: position, departmentId: department._id });
      result.positions++;
    }
  }

  return result;
}
