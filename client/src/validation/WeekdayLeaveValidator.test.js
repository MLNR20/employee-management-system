import { WeekdayLeaveValidator } from "./WeekdayLeaveValidator";
// The form rules need no data: keep the hooks, and the network client behind them, out of the test.
jest.mock("../hooks/useEntities", () => ({}));
jest.mock("../hooks/useLeaveDecision", () => () => ({}));
import { leaveRequestResource } from "../resources/leave";

test("weekdays pass, and so does a form with a date still missing", () => {
  expect(WeekdayLeaveValidator.error("2027-01-04", "2027-01-08")).toBeUndefined();
  expect(WeekdayLeaveValidator.error("2027-01-09", "")).toBeUndefined();
});

test("a weekend at either end or in between is reported", () => {
  expect(WeekdayLeaveValidator.error("2027-01-10", "2027-01-11")).toMatch("2027-01-10 is a Sunday");
  expect(WeekdayLeaveValidator.error("2027-01-08", "2027-01-11")).toMatch("2027-01-09 is a Saturday");
});

test("the administrator's leave form shows the same message under its To field", () => {
  const { validate } = leaveRequestResource.fields.find((field) => field.name === "endDate");
  expect(validate("2027-01-11", { startDate: "2027-01-08" })).toMatch("2027-01-09 is a Saturday");
  expect(validate("2027-01-08", { startDate: "2027-01-04" })).toBeUndefined();
  expect(validate("2027-01-04", { startDate: "2027-01-08" })).toMatch("before the start date");
});
