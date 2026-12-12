import { act } from "react";
import { createRoot } from "react-dom/client";
import Clock from "./Clock";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test("shows the time now and keeps ticking", () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 12, 9, 0, 0));
  const container = document.createElement("div");
  const root = createRoot(container);

  act(() => root.render(<Clock />));
  expect(container.textContent).toContain(new Date(2026, 11, 12, 9, 0, 0).toLocaleTimeString());
  expect(container.textContent).toContain("2026");

  act(() => jest.advanceTimersByTime(1000));
  expect(container.textContent).toContain(new Date(2026, 11, 12, 9, 0, 1).toLocaleTimeString());

  act(() => root.unmount());
  jest.useRealTimers();
});
