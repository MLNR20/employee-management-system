import { act } from "react";
import { createRoot } from "react-dom/client";
import OvertimeFeedbackModal from "./OvertimeFeedbackModal";
import OvertimeRequestModal from "./OvertimeRequestModal";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let container;
let root;

// jsdom has the dialog element but cannot open it.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
});
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const show = (element) => act(() => root.render(element));
const click = (text) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent === text).click());
// React watches the element's own value setter, so set the value the way typing does.
const type = (selector, value) =>
  act(() => {
    const input = document.querySelector(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

test("the review sends the picked request's id, the note and the decision", () => {
  const onDecide = jest.fn();
  show(<OvertimeFeedbackModal overtimeRequestId="ot-1" summary="Ann, Monday" onDecide={onDecide} onClose={() => {}} />);

  type("#overtime-notes", " Fine ");
  click("Approve");
  click("Decline");

  expect(onDecide.mock.calls).toEqual([
    [{ overtimeRequestId: "ot-1", notes: "Fine", decision: "approve" }],
    [{ overtimeRequestId: "ot-1", notes: "Fine", decision: "decline" }],
  ]);
});

test("filing overtime refuses an end before the start, then sends only the employee's fields", () => {
  const onSubmit = jest.fn();
  show(<OvertimeRequestModal onSubmit={onSubmit} onClose={() => {}} />);

  type("#overtime-day", "2026-03-02");
  type("#overtime-start", "2026-03-02T20:00");
  type("#overtime-end", "2026-03-02T17:00");
  click("Send request");
  expect(document.querySelector("[role=alert]").textContent).toBe("The end must be after the start.");
  expect(onSubmit).not.toHaveBeenCalled();

  type("#overtime-end", "2026-03-02T22:00");
  click("Send request");
  expect(onSubmit).toHaveBeenCalledWith({
    requestDayOfOvertime: "2026-03-02",
    startOvertime: new Date("2026-03-02T20:00").toISOString(),
    endOvertime: new Date("2026-03-02T22:00").toISOString(),
    description: "",
  });
});
