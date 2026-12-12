import { formatDay } from "../../domain/dashboard/overview";
import { ChartSkeleton } from "../Skeleton";

// Bottom of the bar first. "On leave" is only listed when some day in view has it.
const segments = [
  { key: "present", label: "Present", color: "#2563eb" },
  { key: "late", label: "Late", color: "#c084fc" },
  { key: "onLeave", label: "On leave", color: "#ea580c", optional: true },
  { key: "noRecord", label: "No record", color: "#9ca3af" },
];

/** One stacked bar per working day, with the share of employees who timed in above it. */
export default function AttendanceBars({ history = [], loading, error }) {
  const shown = segments.filter((segment) => !segment.optional || history.some((day) => day[segment.key] > 0));

  return (
    <section className="dash-card">
      <div className="dash-card-head">
        <h2 className="dash-title">Attendance, last 10 working days</h2>
        <ul className="dash-legend">
          {shown.map((segment) => (
            <li key={segment.key}>
              <span className="dash-swatch" style={{ background: segment.color }} />
              {segment.label}
            </li>
          ))}
        </ul>
      </div>

      {loading ? (
        <ChartSkeleton label="Loading the attendance chart" />
      ) : error ? (
        <p className="dash-error">Something went wrong loading the data.</p>
      ) : (
        <>
          <ol className="dash-bars">
            {history.map((day) => {
              const total = segments.reduce((sum, segment) => sum + day[segment.key], 0);
              const rate = total ? `${Math.round(((day.present + day.late) / total) * 100)}%` : "–";
              const detail = shown.map((segment) => `${day[segment.key]} ${segment.label.toLowerCase()}`).join(", ");
              const label = `${formatDay(day.date)}: ${rate} timed in. ${detail}`;
              return (
                <li key={day.date} className="dash-bar" title={label} aria-label={label} tabIndex={0}>
                  <span className="dash-bar-rate">{rate}</span>
                  <span className="dash-bar-stack">
                    {[...shown]
                      .reverse()
                      .filter((segment) => day[segment.key] > 0)
                      .map((segment) => (
                        <span key={segment.key} style={{ flexGrow: day[segment.key], background: segment.color }} />
                      ))}
                  </span>
                  <span className="dash-bar-date">{formatDay(day.date)}</span>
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
