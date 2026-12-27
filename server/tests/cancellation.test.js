// The cancellation token, the middleware that gives one to every request, and the database hooks that obey
// it. No database is needed: a cancelled query fails before mongoose looks for a connection.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import mongoose from "mongoose";
import "../src/infrastructure/persistence/mongo/cancellationPlugin.js";
import {
  CancellationReason,
  CancellationToken,
  CancellationTokenSource,
  checkpointRead,
  checkpointWrite,
  currentToken,
  runWithCancellation,
} from "../src/application/shared/cancellation.js";
import { OperationCanceledError } from "../src/domain/errors.js";
import { createCancellationMiddleware } from "../src/presentation/http/middleware/cancellationMiddleware.js";
import { errorHandler } from "../src/presentation/http/middleware/errorHandler.js";

// Compiled after the plugin, as the app's models are.
const Thing = mongoose.model("cancellationThings", new mongoose.Schema({ name: String }));

const canceled = (reason) => (error) => error instanceof OperationCanceledError && error.reason === reason;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cancelledToken = () => {
  const source = new CancellationTokenSource();
  source.cancel();
  return source.token;
};

test("a source cancels its token once, keeping the first reason", () => {
  const source = new CancellationTokenSource();
  const { token } = source;
  const seen = [];
  token.register((reason) => seen.push(reason));
  token.register(() => seen.push("withdrawn")).dispose();
  assert.equal(token.isCancellationRequested, false);
  token.throwIfCancellationRequested();

  source.cancel("first");
  source.cancel("second");

  assert.equal(token.isCancellationRequested, true);
  assert.equal(token.signal.aborted, true);
  assert.deepEqual(seen, ["first"]);
  assert.throws(() => token.throwIfCancellationRequested(), canceled("first"));
  token.register((reason) => seen.push(`late ${reason}`));
  assert.deepEqual(seen, ["first", "late first"]);
});

test("CancellationToken.none can never be cancelled", () => {
  assert.equal(CancellationToken.none.canBeCanceled, false);
  assert.equal(CancellationToken.none.isCancellationRequested, false);
  CancellationToken.none.throwIfCancellationRequested();
});

test("cancelAfter cancels as a timeout, and dispose stops the countdown", async () => {
  const timed = new CancellationTokenSource(5);
  const disposed = new CancellationTokenSource(5);
  disposed.dispose();
  await sleep(30);
  assert.equal(timed.token.reason, CancellationReason.TIMEOUT);
  assert.equal(disposed.token.isCancellationRequested, false);
});

test("a linked source follows any of its tokens until disposed", () => {
  const first = new CancellationTokenSource();
  const second = new CancellationTokenSource();
  const linked = CancellationTokenSource.createLinkedTokenSource(first.token, second.token);
  const unhooked = CancellationTokenSource.createLinkedTokenSource(first.token);
  unhooked.dispose();

  second.cancel("second went");
  first.cancel("first went");

  assert.equal(linked.token.reason, "second went");
  assert.equal(unhooked.token.isCancellationRequested, false);
});

test("the current token follows async calls, and is none outside a request", async () => {
  const source = new CancellationTokenSource();
  await runWithCancellation(source.token, async () => {
    await sleep(1);
    assert.equal(currentToken(), source.token);
  });
  assert.equal(currentToken(), CancellationToken.none);
});

test("reads stop after cancellation, but not once something has been written", () => {
  runWithCancellation(cancelledToken(), () => {
    assert.throws(checkpointRead, OperationCanceledError);
    assert.throws(checkpointWrite, OperationCanceledError);
  });

  const source = new CancellationTokenSource();
  runWithCancellation(source.token, () => {
    checkpointWrite();
    source.cancel();
    checkpointRead();
    checkpointWrite();
  });

  runWithCancellation(cancelledToken(), checkpointRead, { enforce: false });
});

test("mongoose queries and writes fail without reaching the database once cancelled", async () => {
  const operations = [
    () => Thing.find(),
    () => Thing.findById(new mongoose.Types.ObjectId()),
    () => Thing.countDocuments(),
    () => Thing.aggregate([{ $match: {} }]),
    () => Thing.create({ name: "a" }),
    () => Thing.insertMany([{ name: "a" }]),
    () => Thing.updateOne({}, { name: "b" }),
    () => Thing.findOneAndUpdate({}, { name: "b" }),
    () => Thing.deleteMany({}),
  ];
  for (const operation of operations) {
    await assert.rejects(
      runWithCancellation(cancelledToken(), async () => await operation()),
      OperationCanceledError,
      String(operation)
    );
  }
});

// Over real HTTP: what the middleware does with a client that leaves and a request that takes too long.
let server;
let base;
let outcome; // resolves with what the handler saw once it has finished waiting
let started; // resolves when a handler is running

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => (resolve = done));
  return { promise, resolve };
};

before(async () => {
  const app = express();
  app.use(express.json());
  app.use(createCancellationMiddleware({ timeoutMs: 100 }));

  app.get("/ok", (req, res) => res.json({ cancelled: req.cancellationToken.isCancellationRequested }));
  app.all("/slow", async (req, res) => {
    started.resolve();
    const token = currentToken();
    await new Promise((resolve) => token.register(resolve));
    let stopped = false;
    try {
      checkpointRead();
    } catch (error) {
      stopped = true;
      outcome.resolve({ reason: token.reason, stopped });
      throw error;
    }
    outcome.resolve({ reason: token.reason, stopped });
    res.json({ done: true });
  });
  app.use(errorHandler);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const reset = () => {
  outcome = deferred();
  started = deferred();
};

/** Sends a request and hangs up as soon as the server is working on it. */
const abandon = async (method) => {
  reset();
  const request = http.request(`${base}/slow`, { method });
  request.on("error", () => {});
  request.end();
  await started.promise;
  request.destroy();
  return outcome.promise;
};

test("a request answered in time is not cancelled, even with a JSON body parsed first", async () => {
  const response = await fetch(`${base}/ok`);
  assert.deepEqual(await response.json(), { cancelled: false });
});

test("a client that leaves cancels its request, and a GET stops", async () => {
  assert.deepEqual(await abandon("GET"), { reason: CancellationReason.CLIENT_CLOSED, stopped: true });
});

test("a client that leaves does not stop a request that changes data", async () => {
  assert.deepEqual(await abandon("POST"), { reason: CancellationReason.CLIENT_CLOSED, stopped: false });
});

test("a GET that runs too long is answered with 503", async () => {
  reset();
  const response = await fetch(`${base}/slow`);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "REQUEST_TIMEOUT");
});

test("a POST that runs too long still finishes, with its context intact after the body", async () => {
  reset();
  const response = await fetch(`${base}/slow`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ a: 1 }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await outcome.promise, { reason: CancellationReason.TIMEOUT, stopped: false });
});
