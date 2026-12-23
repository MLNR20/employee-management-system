import { useState } from "react";
import { useCan, usePayrollPeriods } from "../hooks/useEntities";
import { startedPeriods } from "../domain/payroll/periods";

const labelClass = "text-xs font-semibold text-gray-600 whitespace-nowrap";
const fieldClass =
  "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block h-10 px-3";

const NONE = { from: "", to: "" };

/**
 * Payroll period, From and To, with Apply and Clear, for the card above a dated table.
 * `onApply({ from, to })` gets "YYYY-MM-DD" days, both included; "" leaves that end open.
 *
 * Choosing a payroll period fills in its two dates. The periods are HR's (the server lists them only
 * with salary-rates:view), so without that permission only the dates are offered.
 */
export default function DateRangeFilter({ onApply }) {
  const [draft, setDraft] = useState(NONE);
  const [applied, setApplied] = useState(NONE);
  const { allowed: canSeePeriods } = useCan("salary-rates:view");
  const periods = usePayrollPeriods({ enabled: canSeePeriods });
  const schedule = startedPeriods(periods.data ?? []);

  // Follows the dates, so editing one of them no longer names a period.
  const selected = schedule.find((item) => item.from === draft.from && item.to === draft.to);
  const backwards = Boolean(draft.from && draft.to && draft.from > draft.to);
  const hasFilter = [applied, draft].some((range) => range.from || range.to);

  const apply = (next) => {
    setDraft(next);
    setApplied(next);
    onApply(next);
  };

  const dateField = (name, label) => (
    <div className="flex flex-row items-center gap-2">
      <label htmlFor={`filter-${name}`} className={labelClass}>
        {label}
      </label>
      <input
        type="date"
        id={`filter-${name}`}
        className={`${fieldClass} w-44`}
        value={draft[name]}
        onChange={(e) => setDraft((was) => ({ ...was, [name]: e.target.value }))}
      />
    </div>
  );

  return (
    <form
      aria-label="Filter by date"
      className="flex flex-row flex-wrap items-center gap-6 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!backwards) apply(draft);
      }}
    >
      {canSeePeriods && (
        <div className="flex flex-row items-center gap-2">
          <label htmlFor="filter-payroll-period" className={labelClass}>
            Payroll period
          </label>
          <select
            id="filter-payroll-period"
            className={`${fieldClass} w-56`}
            value={selected?.id ?? ""}
            disabled={periods.isLoading}
            onChange={(e) => {
              const item = schedule.find((period) => period.id === e.target.value);
              setDraft(item ? { from: item.from, to: item.to } : NONE);
            }}
          >
            <option value="">{draft.from || draft.to ? "Custom dates" : "All dates"}</option>
            {schedule.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      )}
      {dateField("from", "From")}
      {dateField("to", "To")}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={backwards}
          className="h-10 px-5 text-sm font-medium text-gray-900 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 focus:ring-4 focus:ring-gray-200 disabled:opacity-60 disabled:cursor-not-allowed"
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
      {backwards && (
        <p role="alert" className="text-sm text-red-600">
          The From date is after the To date.
        </p>
      )}
    </form>
  );
}
