import express from "express";
import { createCrudRouter, toDto } from "./crudRouter.js";
import { pageable } from "../listPage.js";
import { payrollColumns } from "../listColumns.js";

/**
 * Payroll: HR only, behind "salary-rates:view" like the hourly rates it is built from.
 *   GET  /payroll?from=YYYY-MM-DD&to=YYYY-MM-DD   gross pay, deductions and net pay for a period: the
 *                                                 generated payroll, else a preview
 *   POST /payroll/generate {from, to}             works out and stores that period's payroll (needs
 *                                                 "salary-rates:assign")
 *   POST /payroll/final-pay/:employeeId           what a leaving employee is still owed (stores nothing)
 */
export const createPayrollRouter = ({ payrollUseCases, payrollGenerationService, requireAuth, requirePermission }) => {
  const router = express.Router();
  router.use(requireAuth);

  router.get("/", requirePermission("salary-rates:view"), pageable(payrollColumns), async (req, res) => {
    const period = { from: req.query.from, to: req.query.to };
    const report = payrollGenerationService
      ? await payrollGenerationService.view(period)
      : await payrollUseCases.report(period);
    res.status(200).json({ ...report, count: report.data.length });
  });

  if (payrollGenerationService) {
    router.post("/generate", requirePermission("salary-rates:assign"), async (req, res) => {
      const { from, to } = req.body ?? {};
      const report = await payrollGenerationService.generate({ from, to }, req.user.id);
      res.status(200).json({ ...report, count: report.data.length });
    });
  }

  router.post("/final-pay/:employeeId", requirePermission("salary-rates:view"), async (req, res) => {
    res.status(200).json(await payrollUseCases.finalPay(req.params.employeeId, req.body ?? {}));
  });

  return router;
};

/** GET /payroll-periods: the cut-offs to pick from, newest first. The payroll period job creates them. */
export const createPayrollPeriodRouter = ({ payrollPeriodUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const periods = await payrollPeriodUseCases.listPeriods();
    res.status(200).json({ count: periods.length, data: periods.map(toDto) });
  });

  return router;
};

/** The deductions taken from pay: reading needs "salary-rates:view", changing "salary-rates:assign". */
export const createPayrollDeductionRouter = ({ payrollDeductionUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  return createCrudRouter({
    router,
    entityName: "Deduction",
    useCases: {
      list: payrollDeductionUseCases.listDeductions,
      listPage: payrollDeductionUseCases.listDeductionsPage,
      get: payrollDeductionUseCases.getDeduction,
      add: payrollDeductionUseCases.addDeduction,
      update: payrollDeductionUseCases.updateDeduction,
      remove: payrollDeductionUseCases.deleteDeduction,
    },
  });
};

/** The tax table: reading needs "salary-rates:view", changing "salary-rates:assign". */
export const createTaxTableRouter = ({ taxTableUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  return createCrudRouter({
    router,
    entityName: "Tax bracket",
    useCases: {
      list: taxTableUseCases.listBrackets,
      listPage: taxTableUseCases.listBracketsPage,
      get: taxTableUseCases.getBracket,
      add: taxTableUseCases.addBracket,
      update: taxTableUseCases.updateBracket,
      remove: taxTableUseCases.deleteBracket,
    },
  });
};
