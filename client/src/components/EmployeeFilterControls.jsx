import { useState } from "react";
import { useDepartments, usePositions } from "../hooks/useEntities";

const labelClass = "text-xs font-semibold text-gray-600 whitespace-nowrap";
const fieldClass =
  "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block h-10 px-3";

const unique = (names) => [...new Set(names)].sort((a, b) => a.localeCompare(b));

const pad = (number) => String(number).padStart(2, "0");

/** The current day, month or year, as the value each kind of period picker holds. */
const currentValue = (period, now = new Date()) => {
  const month = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  return { day: `${month}-${pad(now.getDate())}`, month, year: String(now.getFullYear()) }[period] ?? "";
};

const NONE = { period: "", date: "", department: "", position: "" };

/**
 * Department and Position dropdowns with an Apply button, for the toolbar of a per-employee table,
 * beside its search box. Nothing is asked of the server until Apply, so the choices go together.
 * `onApply({ period, date, department, position })` gets them all.
 *
 * With `withPeriod`, a Daily / Monthly / Yearly dropdown and its date picker come first: `period` is
 * "day", "month" or "year" and `date` is "YYYY-MM-DD", "YYYY-MM" or "YYYY" (both "" for all dates).
 *
 * With a department chosen, only its own positions are offered; choosing another department
 * clears a position that does not belong to it.
 */
export default function EmployeeFilterControls({ onApply, withPeriod = false }) {
  const [draft, setDraft] = useState(NONE);
  const [applied, setApplied] = useState(NONE);
  const { data: departments = [] } = useDepartments();
  const { data: positions = [] } = usePositions();

  const chosen = departments.find((d) => d.name === draft.department);
  const positionNames = unique(
    positions.filter((p) => !draft.department || p.departmentId === chosen?.id).map((p) => p.name)
  );
  const hasFilter = [applied, draft].some((f) => f.period || f.department || f.position);
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, back) => String(thisYear - back));

  const apply = (next) => {
    setDraft(next);
    setApplied(next);
    // A period with no date picked yet narrows nothing.
    onApply(next.date ? next : { ...next, period: "" });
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
      {withPeriod && (
        <div className="flex flex-row items-center gap-2">
          <label htmlFor="filter-period" className={labelClass}>
            Period
          </label>
          <select
            id="filter-period"
            className={`${fieldClass} w-32`}
            value={draft.period}
            onChange={(e) => setDraft((was) => ({ ...was, period: e.target.value, date: currentValue(e.target.value) }))}
          >
            <option value="">All dates</option>
            <option value="day">Daily</option>
            <option value="month">Monthly</option>
            <option value="year">Yearly</option>
          </select>
          {draft.period === "year" ? (
            <select
              aria-label="Year"
              className={`${fieldClass} w-32`}
              value={draft.date}
              onChange={(e) => setDraft((was) => ({ ...was, date: e.target.value }))}
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          ) : draft.period ? (
            <input
              type={draft.period === "day" ? "date" : "month"}
              aria-label={draft.period === "day" ? "Day" : "Month"}
              className={`${fieldClass} w-44`}
              value={draft.date}
              onChange={(e) => setDraft((was) => ({ ...was, date: e.target.value }))}
            />
          ) : null}
        </div>
      )}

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
