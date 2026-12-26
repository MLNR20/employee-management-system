const key = (name) => String(name ?? "").trim().toLowerCase();

/**
 * Finds the department a stored name refers to, ignoring case and surrounding spaces. Returns null when
 * none matches, or more than one does: a guess would put someone in the wrong department.
 */
export const createDepartmentMatcher = (departments) => {
  const byName = new Map();
  for (const department of departments) {
    const name = key(department.name);
    byName.set(name, byName.has(name) ? null : department);
  }
  return (name) => (key(name) && byName.get(key(name))) || null;
};
