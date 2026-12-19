import SidebarIcon from "./SidebarIcon";
import { SkeletonBar } from "./Skeleton";

/**
 * The summary card used on every screen that shows figures: a tinted icon beside a small bold label,
 * the number in large type, and a gray line under it saying what it covers (or a link to the list behind it).
 *
 *   <StatCard label="Present" value={12} note="Timed in on time" icon="checkCircle" tone="blue" />
 *   <StatCard label="Total employees" value={108} icon="users" note={<Link to="/employees">View directory →</Link>} />
 *
 * icon is a name from SidebarIcon. tone tints it: gray (default), blue, purple, orange, green or red.
 * note is any node, text or a link to the list behind the figure.
 * While `loading`, a placeholder stands in for the number. Put several in a `stat-grid`.
 */
export default function StatCard({ label, value, note, icon, tone = "gray", loading = false }) {
  return (
    <div className={`stat-card dash-tone-${tone}`}>
      {icon && (
        <span className="dash-icon">
          <SidebarIcon name={icon} />
        </span>
      )}
      <div className="stat-card-body" aria-busy={loading}>
        <p className="stat-card-label">{label}</p>
        <p className="stat-card-value">{loading ? <SkeletonBar width="3rem" /> : value}</p>
        {note && <p className="stat-card-note">{note}</p>}
      </div>
    </div>
  );
}
