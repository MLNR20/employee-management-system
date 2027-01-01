import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { hstsMiddleware, HSTS_VALUE } from "../src/presentation/http/middleware/hstsMiddleware.js";

let server;
let base;

before(async () => {
  const app = express();
  app.set("trust proxy", 1); // as on Render, where the proxy says how the browser connected
  app.use(hstsMiddleware);
  app.get("/", (req, res) => res.end());
  await new Promise((resolve) => (server = app.listen(0, resolve)));
  base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

const header = async (headers) => (await fetch(base, { headers })).headers.get("strict-transport-security");

test("requests that came over HTTPS are told to keep using it", async () => {
  assert.equal(await header({ "X-Forwarded-Proto": "https" }), HSTS_VALUE);
});

test("plain HTTP gets no HSTS header", async () => {
  assert.equal(await header({}), null);
});
