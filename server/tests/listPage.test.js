import { test } from "node:test";
import assert from "node:assert/strict";
import { pageRows, pageable } from "../src/presentation/http/listPage.js";
import * as columns from "../src/presentation/http/listColumns.js";

const names = { fullName: {}, username: {} };
const people = [
  { fullName: "Carla Cruz", username: "carla" },
  { fullName: "Ana Reyes", username: "ana" },
  { fullName: "Ben Santos", username: "ben" },
];
const query = (extra) => ({ page: "1", pageSize: "2", ...extra });
const namesOf = (rows) => rows.map((row) => row.fullName);

test("a page carries its rows and the totals of everything that matched", () => {
  const first = pageRows(people, query(), names);
  assert.deepEqual(namesOf(first.items), ["Carla Cruz", "Ana Reyes"]);
  assert.deepEqual([first.total, first.page, first.totalPages], [3, 1, 2]);
  assert.deepEqual(namesOf(pageRows(people, query({ page: "2" }), names).items), ["Ben Santos"]);
});

test("search covers the whole list and sorting orders it before it is cut into pages", () => {
  assert.deepEqual(namesOf(pageRows(people, query({ search: "  SANTOS " }), names).items), ["Ben Santos"]);
  const sorted = pageRows(people, query({ sortBy: "fullName", sortDir: "desc" }), names);
  assert.deepEqual(namesOf(sorted.items), ["Carla Cruz", "Ben Santos"]);
});

test("a page past the end is answered with the last one, and unknown sort fields are ignored", () => {
  const past = pageRows(people, query({ page: "9", sortBy: "constructor" }), names);
  assert.deepEqual([past.page, namesOf(past.items)], [2, ["Ben Santos"]]);
});

test("dates and statuses are searched as the viewer reads them", () => {
  const tickets = [{ status: "in_progress", dateCreated: "2026-12-31T20:00:00.000Z" }];
  const found = (search, timeZone) =>
    pageRows(tickets, query({ search, locale: "en-US", timeZone }), columns.ticketColumns).total;
  assert.equal(found("in progress", "UTC"), 1);
  assert.equal(found("1/1/2027", "Asia/Manila"), 1);
  assert.equal(found("1/1/2027", "UTC"), 0);
  assert.equal(found("12/31/2026", "Not/AZone"), 1);
});

test("only a request for a page is cut down", () => {
  const answer = (requestQuery) => {
    let sent;
    const res = { statusCode: 200, json: (body) => (sent = body) };
    pageable(names)({ query: requestQuery }, res, () => res.json({ count: 3, data: people }));
    return sent;
  };
  assert.equal(answer({}).data.length, 3);
  assert.deepEqual([answer(query()).data.length, answer(query()).count], [2, 3]);
});
