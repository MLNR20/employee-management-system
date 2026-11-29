// The attendance history as the employee uses it: the real DataTable with these columns, typed into
// and clicked on.
import { act } from "react";
import { createRoot } from "react-dom/client";
import DataTable from "../datatable/DataTable";
import { attendanceColumns, dayText, timeText } from "./attendanceColumns";

const at = (date, time) => new Date(`${date}T${time}:00`).toISOString();
const day = (date, timeIn, hoursWorked, extra = {}) => ({
  _id: date,
  date,
  timeIn: at(date, timeIn),
  lunchOut: null,
  lunchIn: null,
  timeOut: hoursWorked === null ? null : at(date, "17:00"),
  hoursWorked,
  lateMinutes: 0,
  ...extra,
});

// Newest first, as the server sends them.
const records = [
  day("2026-11-12", "08:00", null),
  day("2026-11-11", "07:45", 8),
  day("2026-11-10", "08:20", 7.67, { lateMinutes: 20 }),
];

let container;
let root;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<DataTable columns={attendanceColumns} data={records} getRowId={(r) => r._id} />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const dates = () => [...container.querySelectorAll("tbody tr td:first-child")].map((cell) => cell.textContent);
const shown = (...days) => days.map(dayText);
const sortBy = (header) => {
  const button = [...container.querySelectorAll("thead button")].find((b) => b.textContent.startsWith(header));
  act(() => button.click());
};
const search = (text) => {
  const input = container.querySelector("input");
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    setValue.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

test("the history is read-only: its only buttons sort and page", () => {
  expect(dates()).toEqual(shown("2026-11-12", "2026-11-11", "2026-11-10"));
  expect(container.querySelectorAll("tbody button, tbody a, tbody input, tbody select")).toHaveLength(0);
  expect(container.querySelector("thead").textContent).toContain("Lunch out");
});

test("dates sort as dates and times by the time of day, with missing values last", () => {
  sortBy("Date");
  expect(dates()).toEqual(shown("2026-11-10", "2026-11-11", "2026-11-12"));
  sortBy("Time in");
  expect(dates()).toEqual(shown("2026-11-11", "2026-11-12", "2026-11-10"));
  sortBy("Hours");
  expect(dates()).toEqual(shown("2026-11-10", "2026-11-11", "2026-11-12"));
});

test("the search matches what is on screen", () => {
  search(dayText("2026-11-11"));
  expect(dates()).toEqual(shown("2026-11-11"));
  search(timeText(at("2026-11-10", "08:20")));
  expect(dates()).toEqual(shown("2026-11-10"));
  search("open");
  expect(dates()).toEqual(shown("2026-11-12"));
  search("20 min");
  expect(dates()).toEqual(shown("2026-11-10"));
});
