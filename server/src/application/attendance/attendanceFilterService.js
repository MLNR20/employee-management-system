import { dateRange, periodRange } from "../../domain/attendance/attendancePeriod.js";
import { normalizePageQuery, toPage } from "../../domain/pagination.js";

// "2026", "2026-03" and "2026-03-02" search the date column; any other text looks for an employee.
const DATE_SEARCH = /^\d{4}(-\d{0,2}){0,2}$/;
const norm = (text) => String(text ?? "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Narrows attendance records by date (a day, a month or a year), by the employees' department and
 * position, and by a search for an employee's name or code. One set of rules for the paged list on
 * screen and for the report that is exported, so both always show the same records.
 *
 * A query is the request's query string: `period` ("day", "month" or "year") with `date`
 * ("YYYY-MM-DD", "YYYY-MM" or "YYYY") or else `from` and `to` days (either alone is open ended), `department`, `position`, `search`, and for a page the
 * usual paging and sorting.
 *
 * @param {Object} deps
 * @param {import("../../domain/interfaces/AttendanceRepository").AttendanceRepository} deps.attendanceRepository
 * @param {import("../../domain/interfaces/EmployeeRepository").EmployeeRepository} deps.employeeRepository
 */
export const createAttendanceFilterService = ({ attendanceRepository, employeeRepository }) => {
  /**
   * The employees the records are narrowed to, or null when the query names none: those in the chosen
   * department and position, and whose name or employment code contains the search text.
   * Attendance records only carry an employee id, so the records are limited to these ids.
   */
  const employeeIdsFor = async ({ department, position, search }) => {
    const byName = search && !DATE_SEARCH.test(search);
    if (!department && !position && !byName) return null;
    const needle = norm(search);
    return (await employeeRepository.findAll())
      .filter((e) => !department || e.department === department)
      .filter((e) => !position || e.position === position)
      .filter(
        (e) =>
          !byName ||
          [e.employmentCode, `${e.first_name} ${e.last_name}`, `${e.last_name} ${e.first_name}`, `${e.last_name}, ${e.first_name}`].some(
            (text) => norm(text).includes(needle)
          )
      )
      .map((e) => e.id);
  };

  /** What the repository is asked for: the range and employee ids, plus any date search text. */
  const criteriaFor = async ({ period, date, from, to }, request) => {
    const range = dateRange(from, to) ?? periodRange(period, date);
    const { department, position, search } = request;
    const employeeIds = await employeeIdsFor({ department, position, search });
    return {
      ...range,
      ...(employeeIds && { employeeIds }),
      // A name search has become employee ids; only a date search is matched against the records.
      search: DATE_SEARCH.test(search) ? search : "",
    };
  };

  return {
    /** One page of the matching records. */
    async page(query = {}) {
      const { department, position, ...request } = normalizePageQuery(query);
      const criteria = await criteriaFor(query, { department, position, search: request.search });
      return toPage(await attendanceRepository.findPage({ ...request, ...criteria }), request);
    },

    /** Every matching record, newest day first. */
    async report(query = {}) {
      return attendanceRepository.findMatching(await criteriaFor(query, normalizePageQuery(query)));
    },
  };
};
