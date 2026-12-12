import { Link } from "react-router-dom";
import Navbar_DS from "../components/navbar_ds";
import SideBar from "../components/sidebar";
import AttendanceBars from "../components/dashboard/AttendanceBars";
import DashboardStats from "../components/dashboard/DashboardStats";
import PendingDecisions from "../components/dashboard/PendingDecisions";
import { ComingUp, Holidays, OnLeaveThisWeek } from "../components/dashboard/SidePanels";
import { formatDay } from "../domain/dashboard/overview";
import { useAccess, useDashboardOverview, useLeaveRequests } from "../hooks/useEntities";

const shortcuts = [
  { to: "/employees/add", label: "+ Add employee", permission: "employees:create", primary: true },
  { to: "/leave-requests/add", label: "File leave", permission: "leave-requests:create" },
  { to: "/payroll", label: "Run payroll", permission: "salary-rates:view" },
];

/** Today in the browser's time zone, for until (or unless) the server says what day it is at work. */
const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** "Saturday, Dec 12, 2026 · Rest day, showing Friday, Dec 11" */
function subtitle(today, overview) {
  const date = formatDay(today, { weekday: "long", month: "short", day: "numeric", year: "numeric" });
  if (!overview || overview.day.date === today) return date;
  const why = overview.todayHoliday ? `Holiday (${overview.todayHoliday})` : "Rest day";
  return `${date} · ${why}, showing ${formatDay(overview.day.date, { weekday: "long", month: "short", day: "numeric" })}`;
}

export default function Dashboard() {
  const { can } = useAccess();
  const { data: overview, isLoading, error } = useDashboardOverview();
  const { data: requests = [], isLoading: leaveLoading, error: leaveError } = useLeaveRequests();

  const today = overview?.today ?? localToday();
  const seesLeave = can("leave-requests:view");

  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <main className="main-content dash">
        <header className="dash-header">
          <div>
            <h1 className="dash-heading">Dashboard</h1>
            <p className="dash-subtitle">{subtitle(today, overview)}</p>
          </div>
          <div className="dash-shortcuts">
            {shortcuts
              .filter((shortcut) => can(shortcut.permission))
              .map((shortcut) => (
                <Link
                  key={shortcut.to}
                  to={shortcut.to}
                  className={`dash-button ${shortcut.primary ? "dash-button-primary" : "dash-button-light"}`}
                >
                  {shortcut.label}
                </Link>
              ))}
          </div>
        </header>

        <DashboardStats overview={overview} loading={isLoading} can={can} />

        <div className="dash-columns">
          <div className="dash-column">
            {seesLeave && (
              <PendingDecisions requests={requests} today={today} loading={leaveLoading} error={leaveError} can={can} />
            )}
            <AttendanceBars history={overview?.history} loading={isLoading} error={error} />
          </div>
          <div className="dash-column">
            <ComingUp today={today} />
            <Holidays holidays={overview?.holidays} today={today} loading={isLoading} error={error} />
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
