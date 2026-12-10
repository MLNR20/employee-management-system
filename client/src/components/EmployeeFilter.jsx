import { useEffect, useRef, useState } from "react";
import { useDepartments, usePositions } from "../hooks/useEntities";

const selectClass = "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg block w-full p-2.5 font-normal";

const unique = (names) => [...new Set(names)].sort((a, b) => a.localeCompare(b));

/** The funnel button over the employee table: narrows the list to a department and/or a position. */
export default function EmployeeFilter({ department, position, onChange }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const { data: departments = [] } = useDepartments();
  const { data: positions = [] } = usePositions();

  useEffect(() => {
    if (!open) return undefined;
    const onPress = (event) => !box.current.contains(event.target) && setOpen(false);
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // With a department chosen, only its own positions are offered.
  const chosen = departments.find((d) => d.name === department);
  const positionNames = unique(positions.filter((p) => !department || p.departmentId === chosen?.id).map((p) => p.name));
  const count = [department, position].filter(Boolean).length;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((was) => !was)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
      >
        <svg aria-hidden="true" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 4.5h18l-7 8.25v5.25l-4 1.5v-6.75L3 4.5Z" />
        </svg>
        Filter
        {count > 0 && <span className="px-1.5 text-xs font-semibold text-white bg-blue-700 rounded-full">{count}</span>}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Filter employees"
          className="absolute right-0 z-30 w-72 p-4 mt-2 text-left bg-white border border-gray-200 rounded-lg shadow-lg"
        >
          <label htmlFor="filter-department" className="block mb-1 text-sm text-gray-700">
            Department
          </label>
          <select
            id="filter-department"
            className={selectClass}
            value={department}
            // A position belongs to one department, so choosing another clears it.
            onChange={(e) => onChange({ department: e.target.value, position: "" })}
          >
            <option value="">All departments</option>
            {unique(departments.map((d) => d.name)).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <label htmlFor="filter-position" className="block mt-3 mb-1 text-sm text-gray-700">
            Position
          </label>
          <select
            id="filter-position"
            className={selectClass}
            value={position}
            onChange={(e) => onChange({ department, position: e.target.value })}
          >
            <option value="">All positions</option>
            {positionNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={count === 0}
            onClick={() => onChange({ department: "", position: "" })}
            className="mt-4 text-sm font-medium text-blue-700 hover:underline disabled:opacity-50 disabled:no-underline"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
