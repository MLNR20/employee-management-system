// Headcount over time, worked out from each employee's hire date and offboarding.

const day = (date) => new Date(date).toISOString().slice(0, 10);

/**
 * The last `months` months up to `today`, oldest first, as
 * [{ date: "YYYY-MM-01", employees, hired, left }]: who was employed at the month's end, and who joined
 * and left during it. Someone leaves on the last working day of their offboarding. An inactive employee
 * without one is left out, as nothing says when they left.
 */
export function monthlyHeadcount(employees, { months = 12, today = new Date() } = {}) {
  const todayDay = day(today);
  const people = employees
    .filter((employee) => employee.hireDate && (employee.isActive || employee.separation))
    .map((employee) => ({ hired: day(employee.hireDate), left: employee.separation?.lastWorkingDay ?? null }));

  return Array.from({ length: months }, (_, index) => {
    const offset = index - (months - 1);
    const first = new Date(Date.UTC(today.getFullYear(), today.getMonth() + offset, 1));
    const last = day(Date.UTC(today.getFullYear(), today.getMonth() + offset + 1, 0));
    const start = day(first);
    const end = last < todayDay ? last : todayDay; // the current month is counted up to today
    const inMonth = (date) => date !== null && date >= start && date <= end;

    return {
      date: start,
      employees: people.filter(({ hired, left }) => hired <= end && !(left && left <= end)).length,
      hired: people.filter(({ hired }) => inMonth(hired)).length,
      left: people.filter(({ left }) => inMonth(left)).length,
    };
  });
}

/** Current employees per department, largest first: [{ department, count }]. */
export function headcountByDepartment(employees) {
  const counts = new Map();
  for (const employee of employees.filter((e) => e.isActive)) {
    const department = employee.department || "No department";
    counts.set(department, (counts.get(department) ?? 0) + 1);
  }
  return [...counts]
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department));
}
