// Manpower requisitions: who may submit and decide them, HR before upper management, and the history of every change.
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createManpowerRequisitionUseCases } from "../src/application/manpower/manpowerRequisitionUseCases.js";
import { createManpowerRequisitionHistoryService } from "../src/application/manpower/manpowerRequisitionHistoryService.js";
import { createEmployeePortalRouter } from "../src/presentation/http/routes/employeePortalRoutes.js";
import { errorHandler } from "../src/presentation/http/middleware/errorHandler.js";
import { ForbiddenError, InvalidStateError, NotFoundError, ValidationError } from "../src/domain/errors.js";
import {
  InMemoryManpowerRequisitionFormHistoryRepository,
  InMemoryManpowerRequisitionFormRepository,
  InMemoryManpowerRequisitionStepRepository,
  createInMemoryDepartmentRepository,
  createInMemoryEmployeeRepository,
} from "./fakes.js";

async function setup() {
  const sent = [];
  const employeeRepository = createInMemoryEmployeeRepository();
  const departmentRepository = createInMemoryDepartmentRepository();
  const historyRepository = new InMemoryManpowerRequisitionFormHistoryRepository();
  const historyService = createManpowerRequisitionHistoryService({ historyRepository });
  const requisitions = createManpowerRequisitionUseCases({
    formRepository: new InMemoryManpowerRequisitionFormRepository(),
    stepRepository: new InMemoryManpowerRequisitionStepRepository(),
    historyService,
    changeListeners: [historyService.onChange],
    employeeRepository,
    departmentRepository,
    notificationUseCases: { createNotification: async (message) => sent.push(message) },
  });

  const it = await departmentRepository.create({ name: "Information Technology", code: "IT" });
  const hrDept = await departmentRepository.create({ name: "Human Resources", code: "HR" });
  const mgt = await departmentRepository.create({ name: "Management", code: "MGT" });
  const hire = (name, extra = {}) =>
    employeeRepository.create({ first_name: name, last_name: "Lee", email: `${name}@x.test`, departmentId: it.id, ...extra });
  const boss = await hire("Mia");
  const ann = await hire("Ann", { managerId: boss.id });
  const hr = await hire("Hana", { departmentId: hrDept.id });
  const chief = await hire("Cora", { departmentId: mgt.id });

  const submit = (by = boss) => requisitions.create(by.id, { jobTitle: "Developer", description: "Backfill" });
  return { requisitions, sent, boss, ann, hr, chief, hire, hrDept, submit, employeeRepository };
}

test("only managers submit, and it starts unpublished and waiting for HR with a history entry", async () => {
  const { requisitions, ann, boss, hr, submit, sent } = await setup();
  await assert.rejects(submit(ann), ForbiddenError);
  await assert.rejects(requisitions.create(boss.id, { jobTitle: " ", description: "x" }), ValidationError);

  const form = await requisitions.create(boss.id, {
    jobTitle: "Developer",
    description: "Backfill",
    status: "Approved",
    isPublished: true,
  });
  assert.equal(form.status, "Pending HR");
  assert.equal(form.isPublished, false);
  assert.equal(form.departmentName, "Information Technology");
  assert.equal(form.history.length, 1);
  assert.equal(form.history[0].status, "Pending HR");
  assert.equal(form.history[0].approvedBy, "");
  assert.match(form.history[0].notes, /Created by Mia Lee/);
  assert.deepEqual(sent.map((m) => m.recipientEmployeeId), [hr.id]);
});

test("a deactivated employee can neither submit a requisition nor approve one", async () => {
  const { requisitions, boss, hr, submit, employeeRepository } = await setup();
  const form = await submit();

  await employeeRepository.update(boss.id, { isActive: false });
  await employeeRepository.update(hr.id, { isActive: false });

  await assert.rejects(submit(boss), ValidationError);
  await assert.rejects(requisitions.edit(form.id, boss.id, { jobTitle: "Lead", description: "Backfill" }), ValidationError);
  await assert.rejects(requisitions.approve(form.id, hr.id), ValidationError);
});

test("HR approves first, then upper management, each recorded as a step and in the history", async () => {
  const { requisitions, hr, chief, ann, submit } = await setup();
  const form = await submit();

  await assert.rejects(requisitions.approve(form.id, ann.id), ForbiddenError);
  await assert.rejects(requisitions.approve(form.id, chief.id), ForbiddenError);
  const afterHr = await requisitions.approve(form.id, hr.id, { notes: "Within budget" });
  assert.equal(afterHr.status, "Pending Upper Management");
  await assert.rejects(requisitions.approve(form.id, hr.id), ForbiddenError);

  const done = await requisitions.approve(form.id, chief.id);
  assert.equal(done.status, "Approved");
  assert.deepEqual(
    done.steps.map((s) => [s.approverId, s.status, s.description]),
    [
      [hr.id, "Approved", "HR approval"],
      [chief.id, "Approved", "Upper management approval"],
    ]
  );
  assert.deepEqual(
    done.history.map((h) => [h.status, h.approvedBy]),
    [
      ["Pending HR", ""],
      ["Pending Upper Management", hr.id],
      ["Approved", chief.id],
    ]
  );
  assert.match(done.history[1].notes, /Note: Within budget/);
  await assert.rejects(requisitions.approve(form.id, chief.id), InvalidStateError);
});

test("returning needs notes; editing a returned one resubmits it and records what changed", async () => {
  const { requisitions, boss, hr, chief, submit } = await setup();
  const form = await submit();
  await requisitions.approve(form.id, hr.id);

  await assert.rejects(requisitions.edit(form.id, boss.id, { jobTitle: "X", description: "y" }), InvalidStateError);
  await assert.rejects(requisitions.returnForRevision(form.id, chief.id, { notes: "  " }), ValidationError);
  const returned = await requisitions.returnForRevision(form.id, chief.id, { notes: "Name the level" });
  assert.equal(returned.status, "Returned");
  assert.equal(returned.history.at(-1).approvedBy, "");
  assert.match(returned.history.at(-1).notes, /Returned by Cora Lee[\s\S]*Name the level/);

  const edited = await requisitions.edit(form.id, boss.id, { jobTitle: "Senior Developer", description: "Backfill" });
  assert.equal(edited.status, "Pending HR");
  const entry = edited.history.at(-1);
  assert.match(entry.notes, /Job title: "Developer" → "Senior Developer"/);
  assert.match(entry.notes, /Status: "Returned" → "Pending HR"/);
});

test("an edit that changes nothing records nothing, and only the owner can edit", async () => {
  const { requisitions, boss, hr, submit } = await setup();
  const form = await submit();
  const same = await requisitions.edit(form.id, boss.id, { jobTitle: "Developer", description: "Backfill" });
  assert.equal(same.history.length, 1);
  await assert.rejects(requisitions.edit(form.id, hr.id, { jobTitle: "A", description: "b" }), NotFoundError);
});

test("approvers see what waits for them and what they decided, never their own", async () => {
  const { requisitions, ann, hr, chief, hire, hrDept, submit } = await setup();
  const form = await submit();
  assert.deepEqual((await requisitions.listForApprover(hr.id)).map((f) => f.canDecide), [true]);
  assert.deepEqual(await requisitions.listForApprover(chief.id), []);
  await assert.rejects(requisitions.listForApprover(ann.id), ForbiddenError);

  await requisitions.approve(form.id, hr.id);
  assert.deepEqual((await requisitions.listForApprover(hr.id)).map((f) => f.canDecide), [false]);
  assert.deepEqual((await requisitions.listForApprover(chief.id)).map((f) => f.canDecide), [true]);

  // An HR manager's own requisition needs someone else in HR.
  const lead = await hire("Lia", { departmentId: hrDept.id });
  await hire("Rex", { managerId: lead.id, departmentId: hrDept.id });
  const own = await submit(lead);
  await assert.rejects(requisitions.approve(own.id, lead.id), ForbiddenError);
  assert.ok(!(await requisitions.listForApprover(lead.id)).some((f) => f.id === own.id));
});

test("the portal routes use the signed-in employee and map refusals to statuses", async () => {
  const { requisitions, boss, ann, hr } = await setup();
  let user = boss.id;
  const app = express();
  app.use(express.json());
  app.use(
    "/employee-portal",
    createEmployeePortalRouter({
      manpowerRequisitionUseCases: requisitions,
      requireEmployeeAuth: (req, res, next) => {
        req.user = { id: user };
        next();
      },
    })
  );
  app.use(errorHandler);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const call = (method, path, body) =>
    fetch(`http://localhost:${server.address().port}/employee-portal${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });

  try {
    const made = await call("POST", "/manpower-requisitions", {
      jobTitle: "Developer",
      description: "Backfill",
      requestedBy: hr.id,
    });
    assert.equal(made.status, 201);
    const form = await made.json();
    assert.equal(form.requestedBy, boss.id);
    assert.equal((await call("PUT", `/manpower-requisitions/${form._id}`, { jobTitle: "Dev", description: "b" })).status, 200);

    user = ann.id;
    assert.equal((await call("POST", `/manpower-approvals/${form._id}/approve`)).status, 403);
    user = hr.id;
    assert.equal((await call("GET", "/manpower-approvals")).status, 200);
    assert.equal((await call("POST", `/manpower-approvals/${form._id}/return`, {})).status, 400);
    const returned = await (await call("POST", `/manpower-approvals/${form._id}/return`, { notes: "More detail" })).json();
    assert.equal(returned.status, "Returned");
    assert.equal(returned.history.length, 3);
  } finally {
    server.close();
  }
});
