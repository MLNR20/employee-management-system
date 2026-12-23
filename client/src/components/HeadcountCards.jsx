import StatCard from "./StatCard";
import { useDashboardSummary } from "../hooks/useEntities";

/** Today's headcount as three cards: employees in total, present and absent. */
export default function HeadcountCards({ className = "" }) {
  const { data: summary, isLoading } = useDashboardSummary();

  return (
    <div className={`stat-grid stat-grid-roomy ${className}`.trim()}>
      <StatCard label="Total employees" value={summary?.total ?? "-"} note="In total" loading={isLoading} icon="users" />
      <StatCard label="Present" value={summary?.present ?? "-"} note="Today" loading={isLoading} icon="checkCircle" tone="green" />
      <StatCard label="Absent" value={summary?.absent ?? "-"} note="Today" loading={isLoading} icon="xCircle" tone="red" />
    </div>
  );
}
