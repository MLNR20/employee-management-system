import { Link } from "react-router-dom";
import SidebarIcon from "../SidebarIcon";
import { SkeletonBar } from "../Skeleton";

function Stat({ label, value, icon, tone, loading, link, note }) {
  return (
    <div className={`dash-stat dash-tone-${tone}`}>
      <span className="dash-icon">
        <SidebarIcon name={icon} />
      </span>
      <div className="dash-stat-body" aria-busy={loading}>
        <p className="dash-stat-label">{label}</p>
        <p className="dash-stat-value">{loading ? <SkeletonBar width="3rem" /> : value}</p>
        <p className="dash-stat-note">
          {link ? (
            <Link to={link.to}>
              {link.label} <span aria-hidden="true">→</span>
            </Link>
          ) : (
            note
          )}
        </p>
      </div>
    </div>
  );
}

/** The five figures across the top: the headcount, then where everyone was on the day shown. */
export default function DashboardStats({ overview, loading, can }) {
  const day = overview?.day;
  const figure = (key) => day?.[key] ?? "-";

  return (
    <div className="dash-stats">
      <Stat
        label="Total employees"
        value={overview?.total ?? "-"}
        icon="users"
        tone="gray"
        loading={loading}
        link={can("employees:view") && { to: "/employees", label: "View directory" }}
        note="In total"
      />
      <Stat label="Present" value={figure("present")} icon="checkCircle" tone="blue" loading={loading} note="Timed in on time" />
      <Stat label="Late" value={figure("late")} icon="clock" tone="purple" loading={loading} note="Timed in late" />
      <Stat
        label="On approved leave"
        value={figure("onLeave")}
        icon="calendar"
        tone="orange"
        loading={loading}
        link={can("leave-requests:view") && { to: "/leave-requests", label: "View requests" }}
        note="Not timed in"
      />
      <Stat label="No time-in record" value={figure("noRecord")} icon="questionCircle" tone="gray" loading={loading} note="Not on leave" />
    </div>
  );
}
