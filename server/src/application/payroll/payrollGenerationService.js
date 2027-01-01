/**
 * Payroll generation: works out a period's payroll and stores it, so the figures HR paid from stay put
 * when rates, attendance or deductions change afterwards. Generating a period again replaces its run.
 * The HTTP layer decides who may do this.
 *
 * @param {Object} deps
 * @param {{report: Function}} deps.payrollUseCases works out the live figures
 * @param {{findByPeriod: Function, save: Function}} deps.payrollRunRepository
 * @param {() => Date} [deps.clock]
 */
export const createPayrollGenerationService = ({ payrollUseCases, payrollRunRepository, clock = () => new Date() }) => {
  const toReport = ({ from, to, totals, lines, generatedAt }) => ({ from, to, totals, data: lines, generatedAt });

  return {
    /** The generated payroll of a period, else a preview of the live figures (`generatedAt` null). */
    async view(period = {}) {
      const preview = async () => ({ ...(await payrollUseCases.report(period)), generatedAt: null });
      const run = await payrollRunRepository.findByPeriod(String(period.from), String(period.to));
      return run ? toReport(run) : preview();
    },

    async generate(period = {}, administratorId = null) {
      const { from, to, totals, data } = await payrollUseCases.report(period);
      const run = await payrollRunRepository.save({
        from,
        to,
        totals,
        lines: data,
        generatedAt: clock(),
        generatedBy: administratorId,
      });
      return toReport(run);
    },
  };
};
