import { useState } from "react";
import { useDepartments, usePositions } from "../hooks/useEntities";

const labelClass = "text-xs font-semibold text-gray-600 whitespace-nowrap";
const fieldClass =
  "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block h-10 px-3";

const unique = (names) => [...new Set(names)].sort((a, b) => a.localeCompare(b));

const NONE = { department: "", position: "" };

/**
 * Department and Position dropdowns with an Apply button, for the toolbar of a per-employee table,
 * beside its search box. Nothing is asked of the server until Apply, so the choices go together.
 * `onApply({ department, position })` gets them both.
 *
 * With a department chosen, only its own positions are offered; choosing another department
 * clears a position that does not belong to it.
 */
export default function EmployeeFilterControls({ onApply }) {
  const [draft, setDraft] = useState(NONE);
  const [applied, setApplied] = useState(NONE);
  const { data: departments = [] } = useDepartments();
  const { data: positions = [] } = usePositions();

  const chosen = departments.find((d) => d.name === draft.department);
  const positionNames = unique(
    positions.filter((p) => !draft.department || p.departmentId === chosen?.id).map((p) => p.name)
  );
  const hasFilter = [applied, draft].some((f) => f.department || f.position);

  const apply = (next) => {
    setDraft(next);
    setApplied(next);
    onApply(next);
  };

  return (
    <form
      aria-label="Filter employees"
      // "contents": each control is its own item of the toolbar row, so the first stays beside the search box
      // and the rest wrap one by one when the row runs out of room.
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        apply(draft);
      }}
    >
      <div className="flex flex-row items-center gap-2">
        <label htmlFor="filter-department" className={labelClass}>
          Department
        </label>
        <select
          id="filter-department"
          className={`${fieldClass} w-48`}
          value={draft.department}
          onChange={(e) => setDraft((was) => ({ ...was, department: e.target.value, position: "" }))}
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
        <label htmlFor="filter-position" className={labelClass}>
          Position
        </label>
        <select
          id="filter-position"
          className={`${fieldClass} w-48`}
          value={draft.position}
          onChange={(e) => setDraft((was) => ({ ...was, position: e.target.value }))}
        >
          <option value="">All Positions</option>
          {positionNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          className="h-10 px-5 text-sm font-medium text-gray-900 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 focus:ring-4 focus:ring-gray-200"
        >
          Apply
        </button>
        <button
          type="button"
          disabled={!hasFilter}
          onClick={() => apply(NONE)}
          className="text-sm font-medium text-blue-700 hover:underline disabled:opacity-50 disabled:no-underline"
        >
          Clear
        </button>
      </div>
    </form>
  );
}
