import { useDepartments, useEmploymentTypes } from "../hooks/useEntities";

const labelClass = "text-xs font-semibold text-gray-600 whitespace-nowrap";
const fieldClass =
  "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-48 h-10 px-3";

const unique = (names) => [...new Set(names)].sort((a, b) => a.localeCompare(b));

/**
 * Department and Employment Type dropdowns for the toolbar of the employees table, beside the search box.
 * A choice applies at once. `filters` is { department, position, employmentTypeId } and `onChange` gets
 * the part that changed. A position belongs to one department, so choosing another department clears it.
 */
export default function EmployeeTableFilters({ filters, onChange }) {
  const { data: departments = [] } = useDepartments();
  const { data: types = [] } = useEmploymentTypes();

  // Inactive types are not offered, except the one already chosen.
  const typeOptions = types
    .filter((type) => type.isActive !== false || type.id === filters.employmentTypeId)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <div className="flex flex-row items-center gap-2">
        <label htmlFor="employees-department" className={labelClass}>
          Department
        </label>
        <select
          id="employees-department"
          className={fieldClass}
          value={filters.department}
          onChange={(e) => onChange({ department: e.target.value, position: "" })}
        >
          <option value="">All Departments</option>
          {unique(departments.map((d) => d.name)).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-row items-center gap-2">
        <label htmlFor="employees-employment-type" className={labelClass}>
          Employment Type
        </label>
        <select
          id="employees-employment-type"
          className={fieldClass}
          value={filters.employmentTypeId}
          onChange={(e) => onChange({ employmentTypeId: e.target.value })}
        >
          <option value="">All Types</option>
          {typeOptions.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
