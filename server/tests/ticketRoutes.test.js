// Tickets to HR: an employee sends one through the portal, and HR reads them and moves their status.
// Real routes and use cases over in-memory repositories, with a stand-in sign-in that reads the user
// id from a header.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createTicketUseCases } from "../src/application/ticket/ticketUseCases.js";
import { createTicketRouter } from "../src/presentation/http/routes/ticketRoutes.js";
import { createEmployeePortalRouter } from "../src/presentation/http/routes/employeePortalRoutes.js";
import { errorHandler } from "../src/presentation/http/middleware/errorHandler.js";
import { TICKET_DESCRIPTION_MAX } from "../src/domain/ticket/ticketRules.js";
import { createNotificationUseCases } from "../src/application/notification/notificationUseCases.js";
import { InMemoryNotificationRepository, InMemoryTicketRepository, createInMemoryEmployeeRepository } from "./fakes.js";

let server;
let base;
let ann;
let ben;
let inactive;
let ticketRepository;
let notificationUseCases;
const changes = [];

const ADMIN = "000000000000000000000b01";

before(async () => {
  const employeeRepository = createInMemoryEmployeeRepository();
  ticketRepository = new InMemoryTicketRepository();

  const person = (first_name, extra = {}) =>
    employeeRepository.create({ first_name, last_name: "Lee", email: `${first_name.toLowerCase()}@example.com`, ...extra });
  ann = await person("Ann");
  ben = await person("Ben");
  inactive = await person("Cy", { isActive: false });

  notificationUseCases = createNotificationUseCases({ notificationRepository: new InMemoryNotificationRepository() });
  const ticketUseCases = createTicketUseCases({
    ticketRepository,
    employeeRepository,
    notificationUseCases,
    ticketPublisher: { publish: (ticket) => changes.push({ id: ticket.id, status: ticket.status, employeeId: ticket.employeeId }) },
  });

  const signIn = (header) => (req, res, next) => {
    const id = req.headers[header];
    if (!id) return res.status(401).json({ message: "Sign in" });
    req.user = { id };
    next();
  };

  const app = express();
  app.use(express.json());
  app.use("/tickets", createTicketRouter({ ticketUseCases, requireAuth: signIn("x-admin") }));
  app.use("/employee-portal", createEmployeePortalRouter({ ticketUseCases, requireEmployeeAuth: signIn("x-employee") }));
  app.use(errorHandler);
  await new Promise((resolve) => (server = app.listen(0, resolve)));
  base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

const call = async (method, path, { body, admin, employee } = {}) => {
  const response = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(admin ? { "x-admin": admin } : {}),
      ...(employee ? { "x-employee": employee } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json() };
};

const send = (employee, body) => call("POST", "/employee-portal/tickets", { employee: employee.id, body });

test("an employee sends a ticket that starts open, as themselves whatever the body says", async () => {
  const sent = await send(ann, { description: "  My payslip is wrong  ", employeeId: ben.id, status: "closed" });
  assert.equal(sent.status, 200);
  assert.ok(sent.body._id);
  assert.equal(sent.body.description, "My payslip is wrong");
  assert.equal(sent.body.status, "open");
  assert.equal((await ticketRepository.findById(sent.body._id)).employeeId, ann.id);
});

test("a ticket needs a description of a sensible length", async () => {
  for (const body of [{}, { description: "   " }, { description: 5 }, { description: "x".repeat(TICKET_DESCRIPTION_MAX + 1) }]) {
    assert.equal((await send(ann, body)).status, 400, JSON.stringify(body).slice(0, 40));
  }
  assert.equal((await send(ann, { description: "x".repeat(TICKET_DESCRIPTION_MAX) })).status, 200);
});

test("an inactive employee cannot send a ticket", async () => {
  assert.equal((await send(inactive, { description: "Hello" })).status, 404);
});

test("an employee sees only their own tickets, newest first", async () => {
  await send(ben, { description: "First" });
  await send(ben, { description: "Second" });
  const mine = await call("GET", "/employee-portal/tickets", { employee: ben.id });
  assert.equal(mine.status, 200);
  assert.deepEqual(mine.body.data.map((ticket) => ticket.description), ["Second", "First"]);
});

test("HR sees every ticket with the sender's name", async () => {
  await send(ann, { description: "Need a certificate of employment" });
  const all = await call("GET", "/tickets", { admin: ADMIN });
  assert.equal(all.status, 200);
  assert.equal(all.body.count, all.body.data.length);
  assert.equal(all.body.data[0].employeeName, "Ann Lee");
  assert.ok(all.body.data.some((ticket) => ticket.employeeName === "Ben Lee"));
});

test("HR moves a ticket to a new status, and the employee sees it", async () => {
  const { body: sent } = await send(ann, { description: "Change my bank account" });
  const updated = await call("PUT", `/tickets/${sent._id}/status`, { admin: ADMIN, body: { status: "in_progress" } });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.status, "in_progress");
  assert.equal(updated.body.employeeName, "Ann Lee");

  const mine = await call("GET", "/employee-portal/tickets", { employee: ann.id });
  assert.equal(mine.body.data.find((ticket) => ticket._id === sent._id).status, "in_progress");
});

test("only a known status of an existing ticket can be set", async () => {
  const { body: sent } = await send(ann, { description: "Parking pass" });
  const set = (id, status) => call("PUT", `/tickets/${id}/status`, { admin: ADMIN, body: { status } });
  assert.equal((await set(sent._id, "lost")).status, 400);
  assert.equal((await set(sent._id)).status, 400);
  assert.equal((await set("000000000000000000000999", "closed")).status, 404);
});

test("HR's routes need an administrator and the portal's an employee", async () => {
  assert.equal((await call("GET", "/tickets")).status, 401);
  assert.equal((await call("GET", "/tickets", { employee: ann.id })).status, 401); // an employee token is not an admin one
  assert.equal((await call("GET", "/employee-portal/tickets", { admin: ADMIN })).status, 401);
});

test("a new ticket notifies whoever can see tickets, and nobody else", async () => {
  const HR = ["tickets:view"];
  const before = await notificationUseCases.countUnread(HR);
  await send(ann, { description: `Badge ${"x".repeat(300)}` });

  assert.equal(await notificationUseCases.countUnread(HR), before + 1);
  assert.equal(await notificationUseCases.countUnread([]), 0);

  const { items } = await notificationUseCases.listNotificationsPage({}, HR);
  assert.equal(items[0].title, "New HR ticket");
  assert.equal(items[0].subtitle, "Ann Lee");
  assert.ok(items[0].body.startsWith("Badge "));
  assert.ok(items[0].body.length <= 201);
  assert.equal(items[0].recipientEmployeeId, null);

  await assert.rejects(notificationUseCases.markAsRead(items[0].id, []), { name: "NotFoundError" });
  assert.equal(await notificationUseCases.markAllAsRead([]), 0);
  assert.equal((await notificationUseCases.markAsRead(items[0].id, HR)).isRead, true);
});

test("a ticket that was not sent notifies nobody", async () => {
  const before = await notificationUseCases.countUnread(["tickets:view"]);
  await send(ann, {});
  await send(inactive, { description: "Hello" });
  assert.equal(await notificationUseCases.countUnread(["tickets:view"]), before);
});

test("a status change is published with the ticket's id, status and sender", async () => {
  const { body: sent } = await send(ben, { description: "Locker key" });
  changes.length = 0;
  await call("PUT", `/tickets/${sent._id}/status`, { admin: ADMIN, body: { status: "resolved" } });
  assert.deepEqual(changes, [{ id: sent._id, status: "resolved", employeeId: ben.id }]);

  await call("PUT", `/tickets/${sent._id}/status`, { admin: ADMIN, body: { status: "lost" } }); // refused
  await call("PUT", "/tickets/000000000000000000000999/status", { admin: ADMIN, body: { status: "closed" } }); // no such ticket
  assert.equal(changes.length, 1);
});

test("a failing publisher does not fail the status change", async () => {
  const useCases = createTicketUseCases({
    ticketRepository,
    employeeRepository: createInMemoryEmployeeRepository(),
    ticketPublisher: { publish: () => { throw new Error("socket down"); } },
  });
  const ticket = await ticketRepository.create({ employeeId: ann.id, description: "Stays saved", status: "open" });
  const original = console.error;
  console.error = () => {};
  try {
    assert.equal((await useCases.updateStatus(ticket.id, "closed")).status, "closed");
  } finally {
    console.error = original;
  }
});
