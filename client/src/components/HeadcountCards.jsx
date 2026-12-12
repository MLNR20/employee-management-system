import StatCard from "./StatCard";
import { useDashboardSummary } from "../hooks/useEntities";

/** Today's headcount as three cards: employees in total, present and absent. */
export default function HeadcountCards({ className = "" }) {
  const { data: summary, isLoading } = useDashboardSummary();

  return (
    <div className={`stat-grid ${className}`.trim()}>
      <StatCard value={summary?.total ?? "-"} label={summary?.total === 1 ? "employee" : "employees"} hint="in total" loading={isLoading} icon="users" />
      <StatCard value={summary?.present ?? "-"} label="present" hint="today" loading={isLoading} icon="checkCircle" accent="green" />
      <StatCard value={summary?.absent ?? "-"} label="absent" hint="today" loading={isLoading} icon="xCircle" accent="red" />
    </div>
  );
}
