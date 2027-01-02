import { useState } from "react";
import Navbar_DS from "../components/navbar_ds";
import SideBar from "../components/sidebar";
import AttendanceBars from "../components/dashboard/AttendanceBars";
import DashboardStats from "../components/dashboard/DashboardStats";
import PendingDecisions from "../components/dashboard/PendingDecisions";
import { ComingUp, Holidays, Milestones, OnLeaveThisWeek } from "../components/dashboard/SidePanels";
import { formatDay, localToday } from "../domain/dashboard/overview";
import { useAccess, useDashboardOverview, useLeaveRequests } from "../hooks/useEntities";
import { resourceAccess } from "../domain/role/access";
import { holidayResource } from "../resources/holidays";

/** "Rest day, showing Friday, Dec 11" when the figures are not today's. */
function dayNote(today, overview) {
  if (!overview || overview.day.date === today) return undefined;
  const why = overview.todayHoliday ? `Holiday (${overview.todayHoliday})` : "Rest day";
  return `${why}, showing ${formatDay(overview.day.date, { weekday: "long", month: "short", day: "numeric" })}`;
}

export default function Dashboard() {
  const { can } = useAccess();
  const [period, setPeriod] = useState("month");
  const { data: overview, isLoading, isPlaceholderData, error } = useDashboardOverview(period);
  const { data: requests = [], isLoading: leaveLoading, error: leaveError } = useLeaveRequests();

  const today = overview?.today ?? localToday();
  const seesLeave = can("leave-requests:view");

  return (
    <div>
      <SideBar />
      <Navbar_DS today={today} note={dayNote(today, overview)} />
      <main className="main-content dash">
        <header className="dash-header">
          <h1 className="dash-heading">Dashboard</h1>
        </header>

        <DashboardStats overview={overview} loading={isLoading} can={can} />

        <div className="dash-columns">
          <div className="dash-column">
            {seesLeave && (
              <PendingDecisions requests={requests} today={today} loading={leaveLoading} error={leaveError} can={can} />
            )}
            <AttendanceBars
              history={overview?.history}
              period={period}
              onPeriodChange={setPeriod}
              // Also while another period loads: the bars on hand are the previous one's.
              loading={isLoading || isPlaceholderData}
              error={error}
            />
          </div>
          <div className="dash-column">
            <ComingUp today={today} />
            <Holidays
              holidays={overview?.holidays}
              today={today}
              loading={isLoading}
              error={error}
              canViewAll={can(resourceAccess(holidayResource).view)}
            />
            {["anniversary", "birthday"].map((kind) => (
              <Milestones key={kind} kind={kind} milestones={overview?.milestones} loading={isLoading} error={error} />
            ))}
            {seesLeave && (
              <OnLeaveThisWeek
                requests={requests}
                day={overview?.day.date ?? today}
                loading={leaveLoading}
                error={leaveError}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
