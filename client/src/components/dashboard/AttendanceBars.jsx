import { formatDay } from "../../domain/dashboard/overview";
import { ChartSkeleton } from "../Skeleton";

// Bottom of the bar first. "On leave" is only listed when some bar in view has it.
const segments = [
  { key: "present", label: "Present", color: "#2563eb" },
  { key: "late", label: "Late", color: "#c084fc" },
  { key: "onLeave", label: "On leave", color: "#ea580c", optional: true },
  { key: "noRecord", label: "No record", color: "#9ca3af" },
];

const periods = [
  { value: "week", label: "Last week" },
  { value: "month", label: "Last 30 days" },
  { value: "year", label: "Last 12 months" },
];

/** More bars than this and their labels are shortened to fit. */
const DENSE = 12;

/** A bar's labels. Month bars are dated "YYYY-MM"; daily ones name the month only where it changes. */
function labelsFor(point, previous, dense) {
  if (point.date.length === 7) {
    const first = `${point.date}-01`;
    return { axis: formatDay(first, { month: "short" }), full: formatDay(first, { month: "long", year: "numeric" }) };
  }
  const full = formatDay(point.date);
  if (!dense) return { axis: full, full };
  const newMonth = previous?.date.slice(0, 7) !== point.date.slice(0, 7);
  return {
    axis: String(Number(point.date.slice(8))),
    month: newMonth ? formatDay(point.date, { month: "short" }) : "",
    full,
  };
}

/** A stacked bar per working day (per month over a year), with the share who timed in above it. */
export default function AttendanceBars({ history = [], period, onPeriodChange, loading, error }) {
  const shown = segments.filter((segment) => !segment.optional || history.some((point) => point[segment.key] > 0));
  const dense = history.length > DENSE;
  const monthly = history[0]?.date.length === 7;

  return (
    <section className="dash-card">
      <div className="dash-card-head">
        <h2 className="dash-title">Attendance</h2>
        <select
          className="dash-select"
          aria-label="Attendance period"
          value={period}
          onChange={(event) => onPeriodChange(event.target.value)}
        >
          {periods.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <ul className="dash-legend">
        {shown.map((segment) => (
          <li key={segment.key}>
            <span className="dash-swatch" style={{ background: segment.color }} />
            {segment.label}
          </li>
        ))}
      </ul>

      {loading ? (
        <ChartSkeleton label="Loading the attendance chart" />
      ) : error ? (
        <p className="dash-error">Something went wrong loading the data.</p>
      ) : (
        <>
          <ol className={`dash-bars${dense ? " dash-bars-dense" : ""}`}>
            {history.map((point, index) => {
              const total = segments.reduce((sum, segment) => sum + point[segment.key], 0);
              const percent = total ? Math.round(((point.present + point.late) / total) * 100) : null;
              const rate = percent === null ? "–" : `${percent}%`;
              const { axis, month, full } = labelsFor(point, history[index - 1], dense);
              const detail = shown.map((segment) => `${point[segment.key]} ${segment.label.toLowerCase()}`).join(", ");
              const label = `${full}: ${rate} timed in. ${detail}${monthly ? " (employee-days)" : ""}`;
              return (
                <li key={point.date} className="dash-bar" title={label} aria-label={label} tabIndex={0}>
                  <span className="dash-bar-rate">{dense && percent !== null ? percent : rate}</span>
                  <span className="dash-bar-stack">
                    {[...shown]
                      .reverse()
                      .filter((segment) => point[segment.key] > 0)
                      .map((segment) => (
                        <span key={segment.key} style={{ flexGrow: point[segment.key], background: segment.color }} />
                      ))}
                  </span>
                  <span className="dash-bar-date">{axis}</span>
                  {dense && !monthly && <span className="dash-bar-date">{month || " "}</span>}
                </li>
              );
            })}
          </ol>
          <p className="dash-muted">Percent shown = employees who timed in (present or late).</p>
        </>
      )}
    </section>
  );
}
