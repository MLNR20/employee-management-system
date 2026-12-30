import { MongoRepository } from "./MongoRepository.js";
import { HrTask } from "../../../domain/hrTask/HrTask.js";
import { HrTaskModel } from "./models/hrTaskModel.js";
import { toBaseProps } from "./models/baseSchema.js";

const toHrTask = (doc) =>
  new HrTask({ ...toBaseProps(doc), title: doc.title, dueDate: doc.dueDate, isRecurring: doc.isRecurring });

export class MongoHrTaskRepository extends MongoRepository {
  constructor() {
    super({ model: HrTaskModel, toEntity: toHrTask, searchFields: ["title"] });
  }
}
