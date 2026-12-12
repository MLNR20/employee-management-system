import { renderToStaticMarkup } from "react-dom/server";
import Avatar, { avatarColor } from "./Avatar";

const textOf = (element) => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(element);
  return container.textContent;
};

test("the icon shows the first letter of the first name", () => {
  expect(textOf(<Avatar firstName="  maria Clara" seed="1" />)).toBe("M");
  expect(textOf(<Avatar firstName="" seed="1" />)).toBe("?");
  expect(textOf(<Avatar seed="1" />)).toBe("?");
});

test("a person keeps their colour, and people get different ones", () => {
  expect(avatarColor("6b1cf8b9e3a663519ddad482")).toBe(avatarColor("6b1cf8b9e3a663519ddad482"));
  const ids = Array.from({ length: 30 }, (_, i) => `6b1cf8b9e3a663519ddad4${(16 + i).toString(16)}`);
  expect(new Set(ids.map(avatarColor)).size).toBeGreaterThan(5);
});
