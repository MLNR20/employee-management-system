import { act } from "react";
import { createRoot } from "react-dom/client";
import EmergencyContactsSection from "./EmergencyContactsSection";
import { EmergencyContact } from "../domain/employee/EmergencyContact";

const mockCreate = jest.fn();
const mockUpdate = jest.fn();
let mockContacts = [];
jest.mock("../hooks/useEntities", () => ({
  useEmployeeEmergencyContacts: () => ({ data: mockContacts, isLoading: false, isError: false }),
  useCreateEmergencyContact: () => ({ mutateAsync: mockCreate, isPending: false }),
  useUpdateEmergencyContact: () => ({ mutateAsync: mockUpdate, isPending: false }),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let container;
let root;

beforeEach(() => {
  mockCreate.mockReset().mockResolvedValue({});
  mockUpdate.mockReset().mockResolvedValue({});
  mockContacts = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const show = (props) => act(() => root.render(<EmergencyContactsSection employeeId="emp-1" canEdit {...props} />));
const button = (text) => [...container.querySelectorAll("button")].find((b) => b.textContent === text);
const click = (text) => act(() => button(text).click());
const submit = () =>
  act(async () => {
    container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
// React watches the input's own value setter, so set the value the way typing does.
const type = (name, value) =>
  act(() => {
    const input = container.querySelector(`input[id$="_${name}"]`);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

const saved = () =>
  new EmergencyContact({
    id: "c-1",
    employeeId: "emp-1",
    firstName: "Maria",
    lastName: "Santos",
    relationship: "Mother",
    phoneNumber: "09171234567",
  });

test("adding a contact saves it for this employee and closes the form", async () => {
  show();
  click("+ Add emergency contact");
  expect(container.querySelector("dialog[open]").textContent).toContain("Add emergency contact");

  await submit();
  expect(container.textContent).toContain("Fill in the contact.");
  expect(mockCreate).not.toHaveBeenCalled();

  type("firstName", "Jose");
  type("lastName", "Reyes");
  type("relationship", "Father");
  type("phoneNumber", "09181234567");
  type("email", "jose@example.test");
  await submit();

  expect(mockCreate).toHaveBeenCalledWith({
    employeeId: "emp-1",
    firstName: "Jose",
    lastName: "Reyes",
    relationship: "Father",
    phoneNumber: "09181234567",
    email: "jose@example.test",
    address: "",
  });
  expect(container.querySelector("form")).toBeNull();
});

test("editing a contact opens it filled in and updates that contact", async () => {
  mockContacts = [saved()];
  show();
  click("Edit");
  expect(container.querySelector('input[id$="_firstName"]').value).toBe("Maria");

  type("relationship", "Guardian");
  await submit();

  expect(mockUpdate).toHaveBeenCalledWith({ id: "c-1", data: expect.objectContaining({ relationship: "Guardian" }) });
  expect(mockCreate).not.toHaveBeenCalled();
});

test("a refused save keeps the form open with the server's reason", async () => {
  mockContacts = [saved()];
  mockUpdate.mockRejectedValue({ response: { data: { message: "Enter a valid email address" } } });
  show();
  click("Edit");
  await submit();

  expect(container.querySelector('[role="alert"]').textContent).toBe("Enter a valid email address");
  expect(container.querySelector("form")).not.toBeNull();
});

test("cancel closes the modal without saving", () => {
  show();
  click("+ Add emergency contact");
  click("Cancel");

  expect(container.querySelector("dialog")).toBeNull();
  expect(mockCreate).not.toHaveBeenCalled();
});

test("without the right to edit, contacts are only shown", () => {
  mockContacts = [saved()];
  show({ canEdit: false });

  expect(container.textContent).toContain("Maria Santos");
  expect(container.querySelector("button")).toBeNull();
});
