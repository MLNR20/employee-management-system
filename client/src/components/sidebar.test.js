import { helpSection, searchPages, sections } from "./sidebar";

// The test runner cannot load the router, and the list of links does not need it.
jest.mock("react-router-dom", () => ({}));

// The collapsed sidebar shows only icons, so no two sections or links may share one.
test("every sidebar section and link has its own icon", () => {
  // A flat section is a plain heading, which has no icon.
  const links = [...sections.filter((section) => !section.flat), ...sections.flatMap((section) => section.items), ...helpSection.items];
  const shared = links.filter((link) => links.some((other) => other !== link && other.icon === link.icon));

  expect(links.every((link) => link.icon)).toBe(true);
  expect(shared.map((link) => `${link.label}: ${link.icon}`)).toEqual([]);
});

const names = (query, can = () => true) => searchPages(sections, query, can).map((page) => page.label);

test("the page search finds pages by name, by tab and by section", () => {
  expect(names("  ATTEND ")).toContain("Attendance");
  expect(names("departments")).toEqual(["Departments"]);
  expect(names("structure")).toEqual(["Departments", "Positions", "Employment Types"]);
  expect(names("time & attendance")).toContain("Holidays");
  expect(names("no such page")).toEqual([]);
});

test("the page search finds Help & Support, which needs no permission", () => {
  const found = searchPages([...sections, helpSection], "support", () => false);

  expect(found.map((page) => page.label)).toEqual(["Help & Support"]);
});

test("the page search leaves out pages without permission", () => {
  expect(names("departments", () => false)).toEqual([]);
});
