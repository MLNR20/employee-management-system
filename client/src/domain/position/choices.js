// What the employee form offers. An employee points at a department by id, and stores the position title
// as text, so a title that has since been removed or renamed is still offered to the employee who holds
// it, marked as unlisted. Each choice is { value, name, listed }.

const byName = (a, b) => a.name.localeCompare(b.name);

/** Active departments, plus the employee's current one even when it is inactive. */
export const departmentChoices = (departments, currentId) =>
  departments
    .filter((d) => d.isActive !== false || d.id === currentId)
    .map((d) => ({ value: d.id, name: d.name, listed: d.isActive !== false }))
    .sort(byName);

export const positionChoices = (positions, departmentId, current) => {
  if (!departmentId) return [];
  const names = positions.filter((p) => p.departmentId === departmentId && p.isActive !== false).map((p) => p.name);
  const choices = [...new Set(names)].map((name) => ({ value: name, name, listed: true })).sort(byName);
  if (current && !names.includes(current)) choices.push({ value: current, name: current, listed: false });
  return choices;
};
