import express from "express";
import { createCrudRouter, toDto } from "./crudRouter.js";
import { pageable } from "../listPage.js";
import { plannerColumns } from "../listColumns.js";

/** Work shifts: full CRUD. DELETE is a soft delete, so a deleted shift disappears from every list. */
export const createWorkShiftRouter = ({ workShiftUseCases, requireAuth }) => {
  const router = express.Router();
  router.use(requireAuth);

  return createCrudRouter({
    router,
    entityName: "Work shift",
    useCases: {
      list: workShiftUseCases.listWorkShifts,
      listPage: workShiftUseCases.listWorkShiftsPage,
      get: workShiftUseCases.getWorkShift,
      add: workShiftUseCases.addWorkShift,
      update: workShiftUseCases.updateWorkShift,
      remove: workShiftUseCases.deleteWorkShift,
    },
  });
};

/**
 * Who works which shift from when. The assigning administrator is always the signed-in one, never
 * taken from the body. Assignments are added and removed, not edited: to move someone, add a new one.
 */
export const createShiftAssignmentRouter = ({
  shiftAssignmentUseCases,
  requireAuth,
  employeeUseCases, // with workShiftUseCases: without both /planner is not served
  workShiftUseCases,
  requirePermission = () => (req, res, next) => next(), // the planner lists employees by name
}) => {
  const router = express.Router();
  router.use(requireAuth);

  // One page of the Shift Planner: the active employees, searched by name, filtered by the shift they are
  // on that day (`shift`: an id, or "none") and sorted by name or shift.
  if (employeeUseCases && workShiftUseCases) {
    const everyMatch = (matched) => ({ matchingIds: matched.map((row) => row._id) });
    const page = pageable(plannerColumns, { extra: everyMatch });
    router.get("/planner", requirePermission("employees:view"), page, async (req, res) => {
      const [employees, assignments, shifts] = await Promise.all([
        employeeUseCases.listEmployees(),
        shiftAssignmentUseCases.listShiftAssignments(),
        workShiftUseCases.listWorkShifts(),
      ]);
      const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.on) ? req.query.on : new Date().toISOString().slice(0, 10);
      const names = new Map(shifts.map((shift) => [String(shift.id), shift.name]));
      // Oldest first, so the newest assignment already in force is the one that stays.
      const inForce = assignments
        .filter((a) => a.effectiveFrom <= day)
        .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom) || new Date(a.dateCreated) - new Date(b.dateCreated));
      const current = new Map(inForce.map((a) => [String(a.employeeId), String(a.shiftId)]));

      const rows = employees
        .filter((employee) => employee.isActive !== false)
        .map((employee) => {
          const shiftId = current.get(String(employee.id));
          return {
            _id: String(employee.id),
            first_name: employee.first_name,
            fullName: `${employee.first_name} ${employee.last_name}`,
            shiftId: shiftId ?? null,
            shiftName: shiftId ? (names.get(shiftId) ?? "Deleted shift") : "",
          };
        })
        .filter(({ shiftId }) => !req.query.shift || (req.query.shift === "none" ? !shiftId : shiftId === req.query.shift));

      res.status(200).json({ count: rows.length, data: rows });
    });
  }

  router.get("/employee/:employeeId", async (req, res) => {
    const assignments = await shiftAssignmentUseCases.listForEmployee(req.params.employeeId);
    res.status(200).json({ count: assignments.length, data: assignments.map(toDto) });
  });

  router.get("/:id/hours", async (req, res) => {
    res.status(200).json(toDto(await shiftAssignmentUseCases.assignmentHours(req.params.id)));
  });

  router.post("/", async (req, res) => {
    const assignment = await shiftAssignmentUseCases.assignShift(req.body ?? {}, req.user.id);
    res.status(200).json(toDto(assignment));
  });

  return createCrudRouter({
    router,
    entityName: "Shift assignment",
    operations: ["list", "get", "delete"],
    useCases: {
      list: shiftAssignmentUseCases.listShiftAssignments,
      listPage: shiftAssignmentUseCases.listShiftAssignmentsPage,
      get: shiftAssignmentUseCases.getShiftAssignment,
      remove: shiftAssignmentUseCases.deleteShiftAssignment,
    },
  });
};
