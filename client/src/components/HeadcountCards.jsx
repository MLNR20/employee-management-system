import StatCard from "./StatCard";
import { useDashboardOverview } from "../hooks/useEntities";
import { headcountOf } from "../domain/dashboard/overview";

/**
 * Employees in total, present and absent, from the same time records as the dashboard. The day is today, or
 * the latest working day when today is a rest day or a holiday.
 */
export default function HeadcountCards({ className = "" }) {
  // The dashboard's default period, so the two screens share one request.
  const { data: overview, isLoading } = useDashboardOverview("month");
  const headcount = headcountOf(overview);

  return (
    <div className={`stat-grid ${className}`.trim()}>
      <StatCard label="Total employees" value={headcount?.total ?? "-"} note="In total" loading={isLoading} icon="users" />
      <StatCard
        label="Present"
        value={headcount?.present ?? "-"}
        note={headcount ? `Timed in ${headcount.when}` : "Timed in"}
        loading={isLoading}
        icon="checkCircle"
        tone="green"
      />
      <StatCard
        label="Absent"
        value={headcount?.absent ?? "-"}
        note={headcount ? `No time-in, ${headcount.onLeave} on leave` : "No time-in"}
        loading={isLoading}
        icon="xCircle"
        tone="red"
      />
    </div>
  );
}
