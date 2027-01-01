import { MongoRepository } from "./MongoRepository.js";
import { TaxBracket } from "../../../domain/payroll/TaxBracket.js";
import { DuplicateTaxBracketError } from "../../../domain/errors.js";
import { TaxTableModel } from "./models/taxTableModel.js";
import { toBaseProps } from "./models/baseSchema.js";

const toTaxBracket = (doc) =>
  new TaxBracket({ ...toBaseProps(doc), annualFrom: doc.annualFrom, percent: doc.percent });

export class MongoTaxTableRepository extends MongoRepository {
  constructor() {
    super({ model: TaxTableModel, toEntity: toTaxBracket, duplicateError: () => new DuplicateTaxBracketError() });
  }

  async findAll() {
    const docs = await TaxTableModel.find({}).sort({ annualFrom: 1 }).lean();
    return docs.map(toTaxBracket);
  }

  /** A table reads from the lowest earnings up unless another order is asked for. */
  findPage(request, scope) {
    return super.findPage(request.sortBy ? request : { ...request, sortBy: "annualFrom", sortDir: 1 }, scope);
  }
}
