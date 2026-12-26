import { departmentChoices, positionChoices } from "./choices";

const departments = [
  { id: "d1", name: "Sales", isActive: true },
  { id: "d2", name: "Closed", isActive: false },
];
const positions = [
  { name: "Rep", departmentId: "d1", isActive: true },
  { name: "Lead", departmentId: "d1", isActive: true },
  { name: "Old title", departmentId: "d1", isActive: false },
  { name: "Elsewhere", departmentId: "d2", isActive: true },
];

test("active departments are offered by id, and the current one even when inactive", () => {
  expect(departmentChoices(departments, "")).toEqual([{ value: "d1", name: "Sales", listed: true }]);
  expect(departmentChoices(departments, "d2")).toEqual([
    { value: "d2", name: "Closed", listed: false },
    { value: "d1", name: "Sales", listed: true },
  ]);
});

test("positions come from the chosen department only", () => {
  expect(positionChoices(positions, "d1", "").map((p) => p.name)).toEqual(["Lead", "Rep"]);
  expect(positionChoices(positions, "d1", "Old title").pop()).toEqual({ value: "Old title", name: "Old title", listed: false });
  expect(positionChoices(positions, "", "Rep")).toEqual([]);
});
