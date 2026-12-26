import mongoose from "mongoose";

// Every query and save made inside connection.transaction() joins its session without being passed it.
mongoose.set("transactionAsyncLocalStorage", true);

let supported;

/** Transactions need a replica set (Atlas is one) or a sharded cluster; a lone local server has neither. */
const supportsTransactions = async () => {
  if (supported === undefined) {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    supported = Boolean(hello.setName) || hello.msg === "isdbgrid";
    if (!supported) console.warn("This MongoDB server has no transactions: multi-step changes are written one by one");
  }
  return supported;
};

/** Runs `work` so that everything it writes is kept or discarded together. It may be run again after a conflict. */
export const runInTransaction = async (work) => {
  if (!(await supportsTransactions())) return work();
  let result;
  await mongoose.connection.transaction(async () => {
    result = await work();
  });
  return result;
};
