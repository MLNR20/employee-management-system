import { sections } from "./sidebar";

// The test runner cannot load the router, and the list of links does not need it.
jest.mock("react-router-dom", () => ({}));

// The collapsed sidebar shows only icons, so two links must never share one.
test("every sidebar link has its own icon", () => {
  const links = sections.flatMap((section) => section.items);
  const shared = links.filter((link) => links.some((other) => other !== link && other.icon === link.icon));

  expect(links.every((link) => link.icon)).toBe(true);
  expect(shared.map((link) => `${link.label}: ${link.icon}`)).toEqual([]);
});
