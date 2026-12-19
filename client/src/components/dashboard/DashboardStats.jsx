import { Link } from "react-router-dom";
import StatCard from "../StatCard";

// A link to the list behind a figure when the administrator may open it, else the plain note.
const linkOr = (allowed, to, label, note) =>
  allowed ? (
    <Link to={to}>
      {label} <span aria-hidden="true">→</span>
    </Link>
  ) : (
    note
  );

/** The five figures across the top: the headcount, then where everyone was on the day shown. */
export default function DashboardStats({ overview, loading, can }) {
  const day = overview?.day;
  const figure = (key) => day?.[key] ?? "-";

  return (
    <div className="stat-grid mb-4">
      <StatCard
        label="Total employees"
        value={overview?.total ?? "-"}
        icon="users"
        loading={loading}
        note={linkOr(can("employees:view"), "/employees", "View directory", "In total")}
      />
      <StatCard label="Present" value={figure("present")} icon="checkCircle" tone="blue" loading={loading} note="Timed in on time" />
      <StatCard label="Late" value={figure("late")} icon="clock" tone="purple" loading={loading} note="Timed in late" />
      <StatCard
        label="On approved leave"
        value={figure("onLeave")}
        icon="calendar"
        tone="orange"
        loading={loading}
        note={linkOr(can("leave-requests:view"), "/leave-requests", "View requests", "Not timed in")}
      />
      <StatCard label="No time-in record" value={figure("noRecord")} icon="questionCircle" loading={loading} note="Not on leave" />
    </div>
  );
}
