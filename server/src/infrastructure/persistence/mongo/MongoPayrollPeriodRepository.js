import { MongoRepository } from "./MongoRepository.js";
import { PayrollPeriod } from "../../../domain/payroll/PayrollPeriod.js";
import { PayrollPeriodModel } from "./models/payrollPeriodModel.js";
import { toBaseProps } from "./models/baseSchema.js";

const toPayrollPeriod = (doc) => new PayrollPeriod({ ...toBaseProps(doc), from: doc.from, to: doc.to });

export class MongoPayrollPeriodRepository extends MongoRepository {
  constructor() {
    super({ model: PayrollPeriodModel, toEntity: toPayrollPeriod });
  }

  async addMissing(periods) {
    if (periods.length === 0) return 0;
    const now = new Date();
    const result = await PayrollPeriodModel.bulkWrite(
      periods.map(({ from, to }) => ({
        updateOne: {
          filter: { from },
          update: { $setOnInsert: { from, to, isActive: true, createdAt: now, updatedAt: now } },
          upsert: true,
          timestamps: false, // an existing period is left exactly as it is
        },
      }))
    );
    return result.upsertedCount;
  }
}
