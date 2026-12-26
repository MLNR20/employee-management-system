import { createCrudUseCases } from "../shared/crudUseCases.js";
import { NotFoundError, ValidationError } from "../../domain/errors.js";
import { isMissing } from "../../domain/pickFields.js";
import { localDay } from "../../domain/attendance/localTime.js";
import { computeShiftHours } from "../../domain/attendance/hourComputationService.js";
import { ShiftAssignment } from "../../domain/shift/ShiftAssignment.js";
import {
  assertValidShiftAssignment,
  pickShiftAssignmentFields,
} from "../../domain/shift/shiftAssignmentRules.js";

/**
 * The shift an employee works from a day on. Moving someone is a new assignment with a later date;
 * the shift on any day is the latest assignment that started on or before it.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/ShiftAssignmentRepository").ShiftAssignmentRepository} deps.shiftAssignmentRepository
 * @param {import("../../domain/interfaces/WorkShiftRepository").WorkShiftRepository} deps.workShiftRepository
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {import("../../domain/interfaces/AttendanceRepository").AttendanceRepository} [deps.attendanceRepository]
 *   needed only for assignmentHours
 * @param {import("../../domain/interfaces/HolidayRepository").HolidayRepository} [deps.holidayRepository]
 *   without it no day is a holiday
 * @param {number} [deps.utcOffsetMinutes] the workplace clock, used for "today"
 * @param {() => Date} [deps.now]
 */
export const createShiftAssignmentUseCases = ({
  shiftAssignmentRepository,
  workShiftRepository,
  employeeRepository,
  attendanceRepository,
  holidayRepository,
  utcOffsetMinutes = 0,
  now = () => new Date(),
}) => {
  const crud = createCrudUseCases({
    repository: shiftAssignmentRepository,
    entityName: "Shift assignment",
    validate: assertValidShiftAssignment,
    pickFields: pickShiftAssignmentFields,
  });

  return {
    listShiftAssignments: crud.list,
    listShiftAssignmentsPage: crud.listPage,
    getShiftAssignment: crud.get,
    deleteShiftAssignment: crud.remove,

    /** Puts an employee on a shift from `effectiveFrom` (today when left out), recording who did it. */
    async assignShift(input = {}, assignedBy) {
      assertValidShiftAssignment(input);

      const employee = await employeeRepository.findById(input.employeeId);
      if (!employee || employee.isActive === false) throw new NotFoundError("Employee not found");

      // A deleted shift cannot be given to anyone new.
      if (!(await workShiftRepository.findById(input.shiftId))) {
        throw new ValidationError("That work shift does not exist");
      }

      return crud.add({
        ...input,
        effectiveFrom: isMissing(input.effectiveFrom) ? localDay(now(), utcOffsetMinutes) : input.effectiveFrom,
        assignedBy,
      });
    },

    /**
     * The assignment with its hours worked, overtime and holiday work: the employee's finished days
     * from `effectiveFrom` until their next assignment takes over.
     */
    async assignmentHours(id) {
      const assignment = await crud.get(id);
      const shift = await workShiftRepository.findByIdIncludingDeleted(assignment.shiftId);
      if (!shift) throw new NotFoundError("Work shift not found");

      const history = await shiftAssignmentRepository.findByEmployeeId(assignment.employeeId); // newest first
      const next = history[history.findIndex((other) => other.id === assignment.id) - 1];

      const from = assignment.effectiveFrom;
      const records = (await attendanceRepository.findBetween(from, "9999-12-31", assignment.employeeId)).filter(
        // A day of paid leave is not work on the shift.
        (record) => !record.leaveRequestId && (!next || record.date < next.effectiveFrom)
      );
      const holidays = holidayRepository ? await holidayRepository.findBetween(from, "9999-12-31") : [];

      return new ShiftAssignment({
        ...assignment,
        ...computeShiftHours(records, shift, new Set(holidays.map((holiday) => holiday.date))),
      });
    },

    /** One employee's shifts, newest first. */
    listForEmployee: (employeeId) => shiftAssignmentRepository.findByEmployeeId(employeeId),

    /**
     * The shift an employee works on a "YYYY-MM-DD" day, or null when none is assigned. A shift that
     * has since been deleted still counts: that is how the day was scheduled.
     */
    async effectiveShift(employeeId, day) {
      const assignment = await shiftAssignmentRepository.findEffective(employeeId, day);
      return assignment ? workShiftRepository.findByIdIncludingDeleted(assignment.shiftId) : null;
    },
  };
};
