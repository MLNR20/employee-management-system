// The tax table, payroll generation and the sample-data seed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPayrollUseCases } from "../src/application/payroll/payrollUseCases.js";
import { createPayrollGenerationService } from "../src/application/payroll/payrollGenerationService.js";
import { createPayrollSeed } from "../src/application/payroll/payrollSeedUseCase.js";
import { createTaxTableUseCases } from "../src/application/payroll/taxTableUseCases.js";
import { DEFAULT_TAX_TABLE, taxDeductionRule } from "../src/domain/payroll/taxRules.js";
import { deductionAmount } from "../src/domain/payroll/deductionRules.js";
import { assertValidGovernmentIds } from "../src/domain/employee/governmentIds.js";
import { TaxBracket } from "../src/domain/payroll/TaxBracket.js";
import { PayrollDeduction } from "../src/domain/payroll/PayrollDeduction.js";
import { ValidationError } from "../src/domain/errors.js";
import {
  InMemoryAttendanceRepository,
  InMemoryRepository,
  InMemorySalaryRateRepository,
  createInMemoryEmployeeRepository,
} from "./fakes.js";

const taxTable = () => new InMemoryRepository((props) => new TaxBracket(props), [["annualFrom"]], () => new Error("duplicate"));
const deductionRepository = () =>
  new InMemoryRepository((props) => new PayrollDeduction(props), [["name"]], () => new Error("duplicate"));

const memoryRuns = () => {
  const runs = new Map();
  return {
    findByPeriod: async (from, to) => runs.get(`${from}_${to}`) ?? null,
    save: async (run) => (runs.set(`${run.from}_${run.to}`, run), run),
  };
};

test("tax is progressive over annual earnings, shared out over 24 cut-offs", () => {
  const rule = taxDeductionRule(DEFAULT_TAX_TABLE);
  // [annual earnings, annual tax]
  const cases = [[200000, 0], [250000, 0], [400000, 22500], [800000, 102500], [2000000, 402500], [9000000, 2552500]];
  for (const [annual, tax] of cases) {
    assert.equal(deductionAmount(rule, annual / 24), Math.round((tax / 24) * 100) / 100, `annual ${annual}`);
  }
  assert.equal(taxDeductionRule([]), null);
});

test("a tax bracket needs an amount from 0 and a percent from 0 to 100", async () => {
  const { addBracket } = createTaxTableUseCases({ taxTableRepository: taxTable() });
  await assert.rejects(addBracket({ annualFrom: -1, percent: 10 }), ValidationError);
  await assert.rejects(addBracket({ annualFrom: 0, percent: 101 }), ValidationError);
  await assert.rejects(addBracket({ percent: 10 }), ValidationError);
  assert.equal((await addBracket({ annualFrom: "0", percent: "0" })).annualFrom, 0);
});

test("generated payroll keeps its figures until it is generated again", async () => {
  const employeeRepository = createInMemoryEmployeeRepository();
  const attendanceRepository = new InMemoryAttendanceRepository();
  const taxTableRepository = taxTable();
  const employee = await employeeRepository.create({ first_name: "Ana", last_name: "Cruz", email: "ana@example.com", position: "Staff" });
  await attendanceRepository.create({ employeeId: employee.id, date: "2026-12-01", hoursWorked: 8, hourlyRate: 2000 });

  const service = createPayrollGenerationService({
    payrollUseCases: createPayrollUseCases({
      employeeRepository,
      attendanceRepository,
      salaryRateRepository: new InMemorySalaryRateRepository(),
      taxTableRepository,
    }),
    payrollRunRepository: memoryRuns(),
    clock: () => new Date("2026-12-16T00:00:00Z"),
  });
  const period = { from: "2026-12-01", to: "2026-12-15" };

  assert.equal((await service.view(period)).generatedAt, null);
  const generated = await service.generate(period, "admin");
  assert.equal(generated.totals.netPay, 16000);

  for (const bracket of DEFAULT_TAX_TABLE) await taxTableRepository.create({ ...bracket });
  assert.equal((await service.view(period)).totals.netPay, 16000);

  // 16,000 a cut-off is 384,000 a year: 15% of what is above 250,000, over 24 cut-offs.
  const again = await service.generate(period, "admin");
  assert.deepEqual(again.data[0].deductions, [{ name: "Withholding tax", amount: 837.5 }]);
  assert.equal((await service.view(period)).totals.netPay, 15162.5);
  await assert.rejects(service.generate({ from: "2026-12-15", to: "2026-12-01" }), ValidationError);
});

test("the seed fills in only what is missing and does not tax twice", async () => {
  const employeeRepository = createInMemoryEmployeeRepository();
  const payrollDeductionRepository = deductionRepository();
  const taxTableRepository = taxTable();
  const employee = await employeeRepository.create({ first_name: "Ana", last_name: "Cruz", email: "ana@example.com", position: "Staff", sssNumber: "1234567890" });
  await payrollDeductionRepository.create({ name: "SSS (sample)", method: "percent", percent: 5 });
  await payrollDeductionRepository.create({ name: "Withholding tax (sample)", method: "brackets" });
  const seed = createPayrollSeed({ employeeRepository, payrollDeductionRepository, taxTableRepository });

  assert.deepEqual(await seed.run(), { employees: 1, deductions: 2, taxBrackets: 6 });

  const stored = await employeeRepository.findById(employee.id);
  assert.equal(stored.sssNumber, "1234567890");
  assert.doesNotThrow(() => assertValidGovernmentIds(stored));
  assert.match(stored.tinNumber, /^99\d{10}$/);
  const deductions = await payrollDeductionRepository.findAll();
  assert.equal(deductions.find((d) => d.name === "Withholding tax (sample)").isActive, false);
  assert.deepEqual(await seed.run(), { employees: 0, deductions: 0, taxBrackets: 0 });
});

test("the seed leaves HR's own tax deduction alone", async () => {
  const payrollDeductionRepository = deductionRepository();
  const taxTableRepository = taxTable();
  await payrollDeductionRepository.create({ name: "Income tax", method: "percent", percent: 10 });
  const seed = createPayrollSeed({ employeeRepository: createInMemoryEmployeeRepository(), payrollDeductionRepository, taxTableRepository });

  assert.equal((await seed.run()).taxBrackets, 0);
  assert.equal((await payrollDeductionRepository.findAll())[0].isActive, true);
});
