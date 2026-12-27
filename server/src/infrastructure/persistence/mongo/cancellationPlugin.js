// Makes every query stop before it starts once the current request has been cancelled. Importing this
// registers it for every schema compiled afterwards, so it has to be imported before the models
// (container.js imports it first).

import mongoose from "mongoose";
import { checkpointRead, checkpointWrite } from "../../../application/shared/cancellation.js";

const READS = ["aggregate", "countDocuments", "distinct", "estimatedDocumentCount", "find", "findOne"];
const WRITES = [
  "bulkWrite",
  "deleteMany",
  "deleteOne",
  "findOneAndDelete",
  "findOneAndReplace",
  "findOneAndUpdate",
  "insertMany",
  "replaceOne",
  "save",
  "updateMany",
  "updateOne",
];

export const cancellationPlugin = (schema) => {
  // The hooks take no arguments, so mongoose runs them synchronously and a throw fails the operation.
  for (const operation of READS) schema.pre(operation, () => checkpointRead());
  for (const operation of WRITES) schema.pre(operation, () => checkpointWrite());
};

mongoose.plugin(cancellationPlugin);
