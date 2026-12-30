import { createCrudUseCases } from "../shared/crudUseCases.js";
import { assertValidHrTask, pickHrTaskFields } from "../../domain/hrTask/hrTaskRules.js";

/**
 * The tasks HR keeps for itself.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/Repository").Repository} deps.hrTaskRepository
 */
export const createHrTaskUseCases = ({ hrTaskRepository }) => {
  const crud = createCrudUseCases({
    repository: hrTaskRepository,
    entityName: "HR task",
    validate: assertValidHrTask,
    pickFields: pickHrTaskFields,
  });

  return {
    ...crud,

    /** Fields that are left out keep their stored value. */
    async update(id, input = {}) {
      const { title, dueDate, isRecurring } = await crud.get(id);
      return crud.update(id, { title, dueDate, isRecurring, ...input });
    },
  };
};
