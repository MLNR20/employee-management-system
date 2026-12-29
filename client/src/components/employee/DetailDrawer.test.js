import { act } from "react";
import { createRoot } from "react-dom/client";
import DetailDrawer from "./DetailDrawer";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test("the details view shows its fields, then the history, then the actions", () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() =>
    root.render(
      <DetailDrawer
        title="Leave details"
        heading="Vacation"
        status="approved"
        rows={[["Days", 2], ["Remarks", ""]]}
        history={[{ _id: "filed", status: "pending", dateCreated: "2026-12-01T00:00:00Z", notes: "Filed" }]}
        onClose={() => {}}
      >
        <button type="button">Cancel this request</button>
      </DetailDrawer>
    )
  );

  const text = container.querySelector(".leave-drawer-body").textContent;
  expect(text).toMatch(/Vacation.*approved.*Days2.*History.*pending.*Filed.*Cancel this request/);
  expect(text).not.toMatch(/Remarks/);
  act(() => root.unmount());
});

test("a record without a history has no history section", () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(<DetailDrawer title="T" heading="H" status="pending" rows={[]} onClose={() => {}} />));
  expect(container.textContent).not.toMatch(/History/);
  act(() => root.unmount());
});
