import { InvalidStateError, NotFoundError } from "../../domain/errors.js";
import { assertValidPeriod, buildPayroll } from "../../domain/payroll/payrollRules.js";
import { buildFinalPay, readFinalPayInput } from "../../domain/payroll/finalPayRules.js";
import { withTax } from "../../domain/payroll/taxRules.js";

/**
 * The payroll report (hours, gross pay, deductions and net pay per employee for a period) and the final
 * pay of a leaving employee. Like the salary-rate use cases, these do not check who is asking: the HTTP
 * layer only routes HR here ("salary-rates:view").
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {import("../../domain/interfaces/AttendanceRepository").AttendanceRepository} deps.attendanceRepository
 * @param {import("../../domain/interfaces/SalaryRateRepository").SalaryRateRepository} deps.salaryRateRepository
 * @param {import("../../domain/interfaces/Repository").Repository} [deps.payrollDeductionRepository] without it nothing is deducted
 * @param {import("../../domain/interfaces/Repository").Repository} [deps.taxTableRepository] without it no tax is taken
 * @param {import("../../domain/interfaces/LeaveBalanceRepository").LeaveBalanceRepository} [deps.leaveBalanceRepository]
 *   with leaveTypeRepository, the unused paid leave that final pay converts
 * @param {import("../../domain/interfaces/HolidayRepository").HolidayRepository} [deps.holidayRepository]
 *   without it no day earns a holiday premium
 * @param {import("../../domain/interfaces/LeaveTypeRepository").LeaveTypeRepository} [deps.leaveTypeRepository]
 */
export const createPayrollUseCases = ({
  employeeRepository,
  attendanceRepository,
  salaryRateRepository,
  payrollDeductionRepository,
  taxTableRepository,
  leaveBalanceRepository,
  leaveTypeRepository,
  holidayRepository,
}) => ({
  /** Payroll for the days from `from` to `to` ("YYYY-MM-DD", both included). */
  async report({ from, to } = {}) {
    assertValidPeriod({ from, to });

    const [employees, attendance, rates, deductionRules, holidays, taxRows] = await Promise.all([
      employeeRepository.findAll(),
      attendanceRepository.findBetween(from, to),
      salaryRateRepository.findAll(),
      payrollDeductionRepository?.findAll() ?? [],
      holidayRepository?.findBetween(from, to) ?? [],
      taxTableRepository?.findAll() ?? [],
    ]);

    return buildPayroll({
      // A deactivated employee is not on the payroll; what they are still owed is their final pay.
      employees: employees.filter((employee) => employee.isActive !== false),
      attendance,
      rates,
      deductionRules: withTax(deductionRules, taxRows),
      holidays,
      from,
      to,
    });
  },

  /**
   * What a leaving employee is still owed, worked out afresh each time and stored nowhere.
   * `input`: { from?, leaveDays?, adjustments?: [{ label, amount }] }, see finalPayRules.
   */
  async finalPay(employeeId, input = {}) {
    const employee = await employeeRepository.findById(employeeId);
    if (!employee) throw new NotFoundError("Employee not found");
    if (!employee.separation) {
      throw new InvalidStateError("Final pay is worked out during offboarding: start this employee's offboarding first");
    }
    const { lastWorkingDay } = employee.separation;
    const options = readFinalPayInput(input, lastWorkingDay);
    const yearStart = `${lastWorkingDay.slice(0, 4)}-01-01`;

    const [attendance, rates, deductionRules, balances, leaveTypes, holidays, taxRows] = await Promise.all([
      attendanceRepository.findBetween(options.from < yearStart ? options.from : yearStart, lastWorkingDay, employeeId),
      salaryRateRepository.findByEmployeeId(employeeId),
      payrollDeductionRepository?.findAll() ?? [],
      leaveBalanceRepository?.findByEmployeeId(employeeId) ?? [],
      leaveTypeRepository?.findAll() ?? [],
      holidayRepository?.findBetween(options.from, lastWorkingDay) ?? [],
      taxTableRepository?.findAll() ?? [],
    ]);

    const paidLeave = balances.flatMap((balance) => {
      const type = leaveTypes.find((t) => t.id === balance.leaveTypeId);
      return type?.isPaid && balance.availableLeaves > 0
        ? [{ name: type.name, availableDays: balance.availableLeaves }]
        : [];
    });

    return buildFinalPay({
      employee,
      attendance,
      rates,
      deductionRules: withTax(deductionRules, taxRows),
      paidLeave,
      lastWorkingDay,
      options,
      holidays,
    });
  },
});
