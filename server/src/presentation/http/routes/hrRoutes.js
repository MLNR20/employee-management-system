import express from "express";
import { createCrudRouter, toDto } from "./crudRouter.js";
import { PERMISSION_MODULES } from "../../../domain/role/permissions.js";
import { pageable } from "../listPage.js";
import { administratorColumns } from "../listColumns.js";

// Routers for roles, role assignments, leave types and the administrator list.
// All require a signed-in administrator.

export const createRoleRouter = ({ roleUseCases, requireAuth, authorizationUseCases }) => {
  const router = express.Router();
  router.use(requireAuth);

  // Registered before the CRUD routes so "permissions" is not read as a role id.
  router.get("/permissions", (req, res) => {
    res.status(200).json({ data: PERMISSION_MODULES });
  });

  // What the signed-in administrator may do, so the client can hide screens (HR salary rates, for one)
  // they would only be refused. The server still enforces every permission itself.
  router.get("/mine", async (req, res) => {
    const permissions = authorizationUseCases ? await authorizationUseCases.permissionsFor(req.user.id) : [];
    res.status(200).json({ data: permissions });
  });

  return createCrudRouter({
    router,
    entityName: "Role",
    useCases: {
      list: roleUseCases.listRoles,
      listPage: roleUseCases.listRolesPage,
      get: roleUseCases.getRole,
      add: roleUseCases.addRole,
      update: roleUseCases.updateRole,
      remove: roleUseCases.deleteRole,
    },
  });
};

export const createRoleAssignmentRouter = ({ roleAssignmentUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  return createCrudRouter({
    router,
    entityName: "Role assignment",
    operations: ["create", "list", "get", "delete"], // assignments are never edited
    useCases: {
      list: roleAssignmentUseCases.listRoleAssignments,
      listPage: roleAssignmentUseCases.listRoleAssignmentsPage,
      get: roleAssignmentUseCases.getRoleAssignment,
      add: roleAssignmentUseCases.assignRole,
      remove: roleAssignmentUseCases.deleteRoleAssignment,
    },
  });
};

export const createLeaveTypeRouter = ({ leaveTypeUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  return createCrudRouter({
    router,
    entityName: "Leave type",
    useCases: {
      list: leaveTypeUseCases.listLeaveTypes,
      listPage: leaveTypeUseCases.listLeaveTypesPage,
      get: leaveTypeUseCases.getLeaveType,
      add: leaveTypeUseCases.addLeaveType,
      update: leaveTypeUseCases.updateLeaveType,
      remove: leaveTypeUseCases.deleteLeaveType,
    },
  });
};

export const createLeaveBalanceRouter = ({ leaveBalanceUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  return createCrudRouter({
    router,
    entityName: "Leave balance",
    useCases: {
      list: leaveBalanceUseCases.listLeaveBalances,
      listPage: leaveBalanceUseCases.listLeaveBalancesPage,
      get: leaveBalanceUseCases.getLeaveBalance,
      add: leaveBalanceUseCases.addLeaveBalance,
      update: leaveBalanceUseCases.updateLeaveBalance,
      remove: leaveBalanceUseCases.deleteLeaveBalance,
    },
  });
};

/**
 * Leave requests are filed, then decided: they are never edited or deleted, so
 * only create/list/get are standard routes. The decisions are explicit actions;
 * the approver is always the signed-in administrator, never taken from the body.
 */
export const createLeaveRequestRouter = ({ leaveRequestUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  const decision = (action) => async (req, res) => {
    const request = await leaveRequestUseCases[action](req.params.id, {
      approverId: req.user.id,
      remarks: req.body?.remarks,
    });
    res.status(200).json(toDto(request));
  };

  router.post("/:id/approve", decision("approveLeave"));
  router.post("/:id/reject", decision("rejectLeave"));

  router.post("/:id/cancel", async (req, res) => {
    res.status(200).json(toDto(await leaveRequestUseCases.cancelLeave(req.params.id)));
  });

  router.get("/:id/approvals", async (req, res) => {
    const approvals = await leaveRequestUseCases.listApprovals(req.params.id);
    res.status(200).json({ count: approvals.length, data: approvals.map(toDto) });
  });

  return createCrudRouter({
    router,
    entityName: "Leave request",
    operations: ["create", "list", "get"],
    useCases: {
      list: leaveRequestUseCases.listLeaveRequests,
      listPage: leaveRequestUseCases.listLeaveRequestsPage,
      get: leaveRequestUseCases.getLeaveRequest,
      add: leaveRequestUseCases.fileLeave,
    },
  });
};

export const createAdministratorListRouter = ({ administratorUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  router.get("/", pageable(administratorColumns), async (req, res) => {
    const administrators = await administratorUseCases.listAdministrators();
    res.status(200).json({ count: administrators.length, data: administrators.map(toDto) });
  });

  // Sets a new password for an administrator who forgot theirs.
  router.post("/:id/password", async (req, res) => {
    await administratorUseCases.resetPassword(req.params.id, req.body?.newPassword, req.user.id);
    res.status(204).end();
  });

  return router;
};
