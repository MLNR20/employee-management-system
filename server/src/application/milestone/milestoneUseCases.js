import { upcomingMilestones } from "../../domain/milestone/milestoneRules.js";
import { localDay } from "../../domain/attendance/localTime.js";

/**
 * @param {Object} deps
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 * @param {number} [deps.utcOffsetMinutes] the workplace clock, which says what day it is
 * @param {() => Date} [deps.now] the clock, replaceable in tests
 */
export const createMilestoneUseCases = ({ employeeRepository, utcOffsetMinutes = 0, now = () => new Date() }) => ({
  /** The work anniversaries and birthdays coming up (see domain/milestone/milestoneRules.js). */
  async upcoming() {
    return upcomingMilestones(await employeeRepository.findAll(), localDay(now(), utcOffsetMinutes));
  },
});
