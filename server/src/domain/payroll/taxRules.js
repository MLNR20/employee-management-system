import { ValidationError } from "../errors.js";
import { isMissing, pickFields } from "../pickFields.js";
import { DeductionBase, DeductionMethod } from "./deductionRules.js";

// The tax table holds one row per bracket: the annual earnings it starts above, and the percent taken of
// the earnings within it (up to where the next row starts). Earnings below the first row are not taxed.

/** Each month is paid in two cut-offs. */
export const PERIODS_PER_YEAR = 24;
export const TAX_DEDUCTION_NAME = "Withholding tax";

/** The Philippine rates on compensation income from 2023 (TRAIN law). HR can change them. */
export const DEFAULT_TAX_TABLE = Object.freeze([
  { annualFrom: 0, percent: 0 },
  { annualFrom: 250000, percent: 15 },
  { annualFrom: 400000, percent: 20 },
  { annualFrom: 800000, percent: 25 },
  { annualFrom: 2000000, percent: 30 },
  { annualFrom: 8000000, percent: 35 },
]);

export function assertValidTaxBracket(input) {
  const annualFrom = isMissing(input.annualFrom) ? NaN : Number(input.annualFrom);
  if (!Number.isFinite(annualFrom) || annualFrom < 0) {
    throw new ValidationError("annualFrom must be a number from 0 up");
  }
  const percent = isMissing(input.percent) ? NaN : Number(input.percent);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new ValidationError("percent must be a number from 0 to 100");
  }
}

export function pickTaxBracketFields(input) {
  const picked = pickFields(input, ["annualFrom", "percent", "isActive"]);
  return { ...picked, annualFrom: Number(picked.annualFrom), percent: Number(picked.percent) };
}

/**
 * The tax table as a deduction on one cut-off's pay left after the gross deductions, or null when no row
 * is active. Each row's `base` is the tax on everything below it, so the tax is progressive, and both it
 * and `from` are the annual figures shared out over the cut-offs of a year.
 */
export function taxDeductionRule(rows = []) {
  const sorted = rows.filter((row) => row.isActive !== false).sort((a, b) => a.annualFrom - b.annualFrom);
  if (sorted.length === 0) return null;

  let annualBase = 0;
  const brackets = sorted.map((row, index) => {
    const previous = sorted[index - 1];
    if (previous) annualBase += ((row.annualFrom - previous.annualFrom) * previous.percent) / 100;
    return { from: row.annualFrom / PERIODS_PER_YEAR, base: annualBase / PERIODS_PER_YEAR, percent: row.percent };
  });

  return { name: TAX_DEDUCTION_NAME, method: DeductionMethod.BRACKETS, base: DeductionBase.AFTER_DEDUCTIONS, brackets };
}

/** HR's deductions plus the tax from the tax table, when it has one. */
export function withTax(deductionRules, taxRows) {
  const tax = taxDeductionRule(taxRows);
  return tax ? [...deductionRules, tax] : deductionRules;
}
