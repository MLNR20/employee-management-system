import { test } from "node:test";
import assert from "node:assert/strict";
import { createBorrowingUseCases } from "../src/application/inventory/borrowingUseCases.js";
import { InMemoryBorrowingRepository } from "./fakes.js";

test("the ledger lists everyone's borrowings, newest first", async () => {
  const borrowingRepository = new InMemoryBorrowingRepository();
  await borrowingRepository.create({ itemId: "laptop", employeeId: "ana", borrowedAt: new Date("2026-10-01"), returnedAt: new Date("2026-10-05") });
  await borrowingRepository.create({ itemId: "phone", employeeId: "ben", borrowedAt: new Date("2026-12-01") });
  await borrowingRepository.create({ itemId: "monitor", employeeId: "ana", borrowedAt: new Date("2026-11-01") });
  const { listLedger } = createBorrowingUseCases({ borrowingRepository });

  const ledger = await listLedger();

  assert.deepEqual(ledger.map((entry) => entry.itemId), ["phone", "monitor", "laptop"]);
});
