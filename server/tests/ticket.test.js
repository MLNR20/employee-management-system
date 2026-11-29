import { test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Entity } from "../src/domain/Entity.js";
import { Ticket, TicketStatus } from "../src/domain/ticket/Ticket.js";
import { EmployeeModel } from "../src/infrastructure/persistence/mongo/models/employeeModel.js";
import { TicketModel } from "../src/infrastructure/persistence/mongo/models/ticketModel.js";

const employeeId = new mongoose.Types.ObjectId();

test("a Ticket inherits from Entity and starts open", () => {
  const ticket = new Ticket({ employeeId: "1", description: "Laptop will not start" });

  assert.ok(ticket instanceof Entity);
  assert.equal(ticket.isActive, true);
  assert.equal(ticket.status, TicketStatus.OPEN);
  assert.equal(ticket.description, "Laptop will not start");
});

test("the ticket model fills in the defaults and trims the description", () => {
  const ticket = new TicketModel({ employeeId, description: "  No network  " });

  assert.equal(ticket.validateSync(), undefined);
  assert.equal(ticket.description, "No network");
  assert.equal(ticket.status, TicketStatus.OPEN);
  assert.equal(ticket.isActive, true);
});

test("the ticket model requires an employee and a description, and a known status", () => {
  const { errors } = new TicketModel({ status: "lost" }).validateSync();

  assert.deepEqual(Object.keys(errors).sort(), ["description", "employeeId", "status"]);
});

test("employees reach their tickets through a virtual", () => {
  const { options } = EmployeeModel.schema.virtuals.tickets;

  assert.equal(options.ref, TicketModel.modelName);
  assert.equal(options.foreignField, "employeeId");
});
