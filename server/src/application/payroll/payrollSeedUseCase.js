import { missingGovernmentIds } from "../../domain/employee/sampleGovernmentIds.js";
import { DEFAULT_TAX_TABLE } from "../../domain/payroll/taxRules.js";

// The employee's share, per cut-off. Monthly floors and ceilings are split over the two cut-offs.
const CONTRIBUTIONS = [
  { matches: /\bsss\b/i, rule: { name: "SSS", percent: 5, minAmount: 125, maxAmount: 875 } },
  { matches: /phil\s*health/i, rule: { name: "PhilHealth", percent: 2.5, minAmount: 125, maxAmount: 1250 } },
  { matches: /pag-?\s*ibig/i, rule: { name: "Pag-IBIG", percent: 2, minAmount: null, maxAmount: 100 } },
];
const INCOME_TAX = /\btax\b/i;
const SAMPLE = /\(sample\)$/i;

/**
 * Fills in what a demo needs for payroll to look complete, touching only what is missing, so it is safe
 * to run at every start:
 *   - sample SSS, TIN, PhilHealth and Pag-IBIG numbers for employees without one
 *   - the SSS, PhilHealth and Pag-IBIG deductions, unless HR already has one of that name
 *   - the tax table, when it is empty. A made-up "(sample)" tax deduction is switched off so tax is not
 *     taken twice; any other tax deduction is HR's own, and then no table is added.
 */
export const createPayrollSeed = ({ employeeRepository, payrollDeductionRepository, taxTableRepository }) => ({
  async run() {
    let employees = 0;
    for (const employee of await employeeRepository.findAll()) {
      const ids = missingGovernmentIds(employee);
      if (Object.keys(ids).length === 0) continue;
      await employeeRepository.update(employee.id, ids);
      employees++;
    }

    const existing = await payrollDeductionRepository.findAll();
    let deductions = 0;
    for (const { matches, rule } of CONTRIBUTIONS) {
      if (existing.some((deduction) => matches.test(deduction.name))) continue;
      await payrollDeductionRepository.create({ ...rule, method: "percent", base: "gross" });
      deductions++;
    }

    let taxBrackets = 0;
    const taxes = existing.filter((deduction) => INCOME_TAX.test(deduction.name) && deduction.isActive !== false);
    if ((await taxTableRepository.findAll()).length === 0 && taxes.every((tax) => SAMPLE.test(tax.name))) {
      for (const tax of taxes) await payrollDeductionRepository.update(tax.id, { isActive: false });
      for (const bracket of DEFAULT_TAX_TABLE) {
        await taxTableRepository.create({ ...bracket });
        taxBrackets++;
      }
    }

    return { employees, deductions, taxBrackets };
  },
});
