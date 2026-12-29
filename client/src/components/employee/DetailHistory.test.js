import { leaveHistory } from "./DetailHistory";

const filed = { dateCreated: "2026-12-01T00:00:00Z", dateUpdated: "2026-12-02T00:00:00Z" };
const steps = (leave, by) => leaveHistory({ ...filed, ...leave }, by).map((e) => [e.status, e.dateCreated, e.notes]);

test("a pending leave shows only that it was filed", () => {
  expect(steps({ status: "pending", decision: null }, "Ann Lee")).toEqual([
    ["pending", filed.dateCreated, "Filed by Ann Lee"],
  ]);
});

test("a decided leave adds who decided it, when and why", () => {
  const decision = { decision: "rejected", decidedBy: "Mia Lee", decidedAt: "2026-12-03T00:00:00Z", remarks: "Busy week" };
  expect(steps({ status: "rejected", decision })).toEqual([
    ["pending", filed.dateCreated, "Filed"],
    ["rejected", decision.decidedAt, "Rejected by Mia Lee\nNote: Busy week"],
  ]);
});

test("a cancelled leave says so", () => {
  expect(steps({ status: "cancelled", decision: null })[1]).toEqual(["cancelled", filed.dateUpdated, "Cancelled"]);
});
