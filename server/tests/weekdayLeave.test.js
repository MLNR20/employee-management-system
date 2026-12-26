import { test } from "node:test";
import assert from "node:assert/strict";
import { WeekdayLeaveValidator } from "../src/domain/leave/WeekdayLeaveValidator.js";
import { ValidationError } from "../src/domain/errors.js";

const check = (from, to) => () => WeekdayLeaveValidator.validate(new Date(from), new Date(to));

test("a range of weekdays is accepted", () => {
  assert.doesNotThrow(check("2027-01-04", "2027-01-08"), "Monday to Friday");
  assert.doesNotThrow(check("2027-01-06", "2027-01-06"), "one Wednesday");
});

test("a range with a Saturday or Sunday anywhere in it is refused", () => {
  assert.throws(check("2027-01-09", "2027-01-09"), /2027-01-09 is a Saturday/);
  assert.throws(check("2027-01-10", "2027-01-11"), /2027-01-10 is a Sunday/);
  assert.throws(check("2027-01-08", "2027-01-11"), ValidationError, "Friday to Monday, weekend in between");
  assert.throws(check("2027-01-04", "2027-12-31"), ValidationError, "a long range");
});
