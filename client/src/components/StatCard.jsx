import SidebarIcon from "./SidebarIcon";
import { SkeletonBar } from "./Skeleton";

const accents = {
  blue: "bg-blue-100 text-blue-700",
  green: "bg-green-100 text-green-800",
  purple: "bg-purple-100 text-purple-700",
  yellow: "bg-yellow-100 text-yellow-800",
  red: "bg-red-100 text-red-700",
};

/**
 * A summary card: an icon in a soft coloured square, then the number with its word in bold over a gray
 * line saying what it covers.
 * <StatCard value={12} label="present" hint="today" icon="checkCircle" accent="green" />
 * icon is a name from SidebarIcon. While `loading`, a placeholder stands in for the number.
 */
export default function StatCard({ value, label, hint, icon, accent = "blue", loading = false }) {
  return (
    <div className="flex items-center gap-4 p-5 bg-white border-2 border-gray-200 border-solid rounded-lg">
      {icon && (
        <span className={`flex items-center justify-center shrink-0 w-12 h-12 rounded-lg ${accents[accent] ?? accents.blue}`}>
          <SidebarIcon name={icon} />
        </span>
      )}
      <div className="min-w-0" aria-busy={loading}>
        <p className="text-lg font-bold leading-6 text-gray-900">
          {loading ? (
            <SkeletonBar width="3rem" style={{ display: "inline-block", height: "1.25rem", verticalAlign: "middle" }} />
          ) : (
            value
          )}{" "}
          {label}
        </p>
        {hint && <p className="text-base text-gray-500">{hint}</p>}
      </div>
    </div>
  );
}
