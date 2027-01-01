import { PayrollRunModel } from "./models/payrollRunModel.js";

const toRun = (doc) => ({
  from: doc.from,
  to: doc.to,
  generatedAt: doc.generatedAt,
  generatedBy: doc.generatedBy,
  totals: doc.totals,
  lines: doc.lines ?? [],
});

/** One generated payroll per period. */
export class MongoPayrollRunRepository {
  async findByPeriod(from, to) {
    const doc = await PayrollRunModel.findOne({ from, to }).lean();
    return doc ? toRun(doc) : null;
  }

  /** Stores the run, replacing the one already generated for its period. */
  async save(run) {
    const doc = await PayrollRunModel.findOneAndUpdate({ from: run.from, to: run.to }, run, {
      upsert: true,
      returnDocument: "after",
    }).lean();
    return toRun(doc);
  }
}
