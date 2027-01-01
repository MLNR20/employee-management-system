import { createCrudUseCases } from "../shared/crudUseCases.js";
import { assertValidTaxBracket, pickTaxBracketFields } from "../../domain/payroll/taxRules.js";

/**
 * The rows of the tax table. No two start at the same annual earnings. The HTTP layer decides who may
 * manage them.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/Repository").Repository} deps.taxTableRepository
 */
export const createTaxTableUseCases = ({ taxTableRepository }) => {
  const crud = createCrudUseCases({
    repository: taxTableRepository,
    entityName: "Tax bracket",
    validate: assertValidTaxBracket,
    pickFields: pickTaxBracketFields,
  });

  return {
    listBrackets: crud.list,
    listBracketsPage: crud.listPage,
    getBracket: crud.get,
    addBracket: crud.add,
    updateBracket: crud.update,
    deleteBracket: crud.remove,
  };
};
