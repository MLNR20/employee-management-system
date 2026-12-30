// HR's own task list: a title, a due date and whether it comes back every month.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHrTaskUseCases } from "../src/application/hrTask/hrTaskUseCases.js";
import { HrTask } from "../src/domain/hrTask/HrTask.js";
import { NotFoundError, ValidationError } from "../src/domain/errors.js";
import { InMemoryRepository } from "./fakes.js";

const setup = () =>
  createHrTaskUseCases({ hrTaskRepository: new InMemoryRepository((props) => new HrTask(props), [], () => new Error("unreachable")) });

const input = { title: "  File the government contributions ", dueDate: "2026-01-10" };

test("a task is one-time unless said otherwise, and its title is trimmed", async () => {
  const task = await setup().add(input);

  assert.equal(task.title, "File the government contributions");
  assert.equal(task.isRecurring, false);
  assert.equal(task.isActive, true);
});

test("a title and a real date are required, and recurring is yes or no", async () => {
  const useCases = setup();
  for (const bad of [
    {},
    { ...input, title: "   " },
    { ...input, title: 5 },
    { ...input, title: "x".repeat(121) },
    { ...input, dueDate: undefined },
    { ...input, dueDate: "2026-02-30" },
    { ...input, isRecurring: "yes" },
  ]) {
    await assert.rejects(() => useCases.add(bad), ValidationError, JSON.stringify(bad));
  }
  assert.deepEqual(await useCases.list(), []);
});

test("an update keeps what is left out, and a task can be removed", async () => {
  const useCases = setup();
  const { id } = await useCases.add({ ...input, isRecurring: true });

  const changed = await useCases.update(id, { title: "Remit contributions" });

  assert.equal(changed.title, "Remit contributions");
  assert.equal(changed.dueDate, "2026-01-10");
  assert.equal(changed.isRecurring, true);
  await useCases.remove(id);
  await assert.rejects(() => useCases.get(id), NotFoundError);
});
