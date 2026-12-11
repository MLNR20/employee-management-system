// Payroll periods: two cut-offs a month, created by the payroll period job.
import { test } from "node:test";
import assert from "node:assert/strict";
import { periodsOfMonth, periodsThrough } from "../src/domain/payroll/periodRules.js";
import { createPayrollPeriodUseCases } from "../src/application/payroll/periodUseCases.js";
import { msUntilNextRun, startPayrollPeriodJob } from "../src/infrastructure/jobs/payrollPeriodJob.js";
import { InMemoryPayrollPeriodRepository } from "./fakes.js";

const PH = 480; // UTC+8
const useCasesFrom = (firstMonth) =>
  createPayrollPeriodUseCases({
    payrollPeriodRepository: new InMemoryPayrollPeriodRepository(),
    utcOffsetMinutes: PH,
    firstMonth,
  });
const spans = (periods) => periods.map((p) => `${p.from.slice(5)}..${p.to.slice(5)}`);

test("each month has a 1st-15th and a 16th-to-last-day cut-off", () => {
  assert.deepEqual(spans(periodsOfMonth("2026-11")), ["11-01..11-15", "11-16..11-30"]);
  assert.deepEqual(spans(periodsOfMonth("2026-12")), ["12-01..12-15", "12-16..12-31"]);
  assert.deepEqual(spans(periodsOfMonth("2027-02")), ["02-01..02-15", "02-16..02-28"]);
  assert.deepEqual(spans(periodsOfMonth("2028-02")), ["02-01..02-15", "02-16..02-29"]);
});

test("periods run month by month across a new year", () => {
  const periods = periodsThrough("2027-01", "2026-11");
  assert.deepEqual(periods.map((p) => p.from), [
    "2026-11-01", "2026-11-16", "2026-12-01", "2026-12-16", "2027-01-01", "2027-01-16",
  ]);
  assert.deepEqual(periodsThrough("2026-09", "2026-10"), []);
});

test("missing periods are added once, up to the month on the workplace clock", async () => {
  const useCases = useCasesFrom("2026-10");

  // 16:30 UTC on 30 November is already 1 December at UTC+8.
  assert.deepEqual(await useCases.ensurePeriods(new Date("2026-11-30T16:30:00Z")), { created: 6 });
  assert.deepEqual(await useCases.ensurePeriods(new Date("2026-12-20T00:00:00Z")), { created: 0 });
  assert.deepEqual(await useCases.ensurePeriods(new Date("2027-01-02T00:00:00Z")), { created: 2 });

  const listed = await useCases.listPeriods();
  assert.equal(listed.length, 8);
  assert.deepEqual([listed[0].from, listed.at(-1).from], ["2027-01-16", "2026-10-01"], "newest first");
});

test("the job is due at 00:05 on the workplace clock", () => {
  const minutes = (instant) => msUntilNextRun(new Date(instant), PH) / 60000;
  assert.equal(minutes("2026-11-30T16:00:00Z"), 5); // midnight local
  assert.equal(minutes("2026-11-30T16:05:00Z"), 24 * 60); // just ran
  assert.equal(minutes("2026-11-30T04:00:00Z"), 12 * 60 + 5); // noon local
});

test("the job runs at once, then again when its timer fires, and survives a failed run", async () => {
  let clock = new Date("2026-10-31T04:00:00Z");
  const useCases = useCasesFrom("2026-10");
  const timers = [];
  const messages = [];
  let fail = false;

  const job = startPayrollPeriodJob({
    payrollPeriodUseCases: {
      ensurePeriods: (now) => (fail ? Promise.reject(new Error("database is down")) : useCases.ensurePeriods(now)),
    },
    utcOffsetMinutes: PH,
    now: () => clock,
    setTimer: (callback, delay) => timers.push({ callback, delay }),
    clearTimer: () => {},
    logger: { log: (message) => messages.push(message), error: (message) => messages.push(message) },
  });
  await job.firstRun;
  assert.equal((await useCases.listPeriods()).length, 2);
  assert.equal(timers.length, 1);

  fail = true;
  await timers[0].callback();
  assert.equal(timers.length, 2, "a failure does not end the schedule");

  fail = false;
  clock = new Date("2026-10-31T16:05:00Z"); // 1 November, local
  await timers[1].callback();
  assert.equal((await useCases.listPeriods()).length, 4);

  job.stop();
  await timers[2].callback();
  assert.equal(timers.length, 3, "nothing is scheduled after stopping");
  assert.deepEqual(messages, [
    "Payroll period job: created 2 payroll periods",
    "Payroll period job failed",
    "Payroll period job: created 2 payroll periods",
  ]);
});
