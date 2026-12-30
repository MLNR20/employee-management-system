import { useState } from "react";
import { Link } from "react-router-dom";
import { useEmployees, useHrTasks } from "../../hooks/useEntities";
import { LeaveStatus, dateOnly } from "../../domain/leave/Leave";
import { awayLabel, formatDay, formatRange, upcomingEvents, weekOf } from "../../domain/dashboard/overview";
import { nameOf } from "../../resources/shared";
import SidebarIcon from "../SidebarIcon";
import { ListSkeleton } from "../Skeleton";
import HrTasksModal from "./HrTasksModal";

const SHOWN = 6;

const eventLooks = {
  cutoff: { icon: "banknotes", tone: "green" },
  thirteenth: { icon: "banknotes", tone: "green" },
  newHire: { icon: "userPlus", tone: "blue" },
  task: { icon: "clipboardList", tone: "blue" },
};

function Panel({ title, icon, children }) {
  return (
    <section className="dash-card dash-panel">
      <h2 className="dash-title">
        <span className="dash-title-icon">
          <SidebarIcon name={icon} />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Item({ icon, tone, title, detail }) {
  return (
    <li className={`dash-item dash-tone-${tone}`}>
      <span className="dash-icon">
        <SidebarIcon name={icon} />
      </span>
      <div>
        <p className="dash-item-title">{title}</p>
        <p className="dash-muted">{detail}</p>
      </div>
    </li>
  );
}

export function ComingUp({ today, canEditTasks = false }) {
  const { data: employees = [], isLoading } = useEmployees();
  const { data: tasks = [] } = useHrTasks();
  const [managing, setManaging] = useState(false);

  return (
    <Panel title="Coming up" icon="calendar">
      {isLoading ? (
        <ListSkeleton rows={3} label="Loading what is coming up" />
      ) : (
        <ul className="dash-items">
          {upcomingEvents({ today, employees, tasks }).map((event) => (
            <Item key={event.id ?? event.kind} {...eventLooks[event.kind]} title={event.title} detail={event.detail} />
          ))}
        </ul>
      )}
      <button type="button" className="dash-button dash-button-light hr-task-open" onClick={() => setManaging(true)}>
        {canEditTasks ? "Manage HR tasks" : "View HR tasks"}
      </button>
      {managing && <HrTasksModal canEdit={canEditTasks} onClose={() => setManaging(false)} />}
    </Panel>
  );
}

export function Holidays({ holidays = [], today, loading, error }) {
  const long = { weekday: "long", month: "short", day: "numeric" };

  return (
    <Panel title="Holidays" icon="calendar">
      {loading ? (
        <ListSkeleton rows={3} label="Loading the holidays" />
      ) : error ? (
        <p className="dash-error">Something went wrong loading the holidays.</p>
      ) : holidays.length === 0 ? (
        <p className="dash-empty">No holidays are on the calendar.</p>
      ) : (
        <ul className="dash-items">
          {holidays.map((holiday) => (
            <Item
              key={holiday.date}
              icon={holiday.type === "special" ? "flag" : "gift"}
              tone="red"
              title={holiday.name}
              // Next year's holidays say so.
              detail={formatDay(holiday.date, holiday.date.slice(0, 4) === today.slice(0, 4) ? long : { ...long, year: "numeric" })}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}

const milestonePanels = {
  anniversary: { title: "Work anniversaries", icon: "award", tone: "purple", empty: "No work anniversaries coming up." },
  birthday: { title: "Birthdays", icon: "gift", tone: "blue", empty: "No birthdays coming up." },
};

/** The upcoming milestones of one kind ("anniversary" or "birthday"), as the dashboard overview lists them. */
export function Milestones({ kind, milestones = [], loading, error }) {
  const { title, icon, tone, empty } = milestonePanels[kind];
  const shown = milestones.filter((milestone) => milestone.kind === kind);

  return (
    <Panel title={title} icon={icon}>
      {loading ? (
        <ListSkeleton rows={2} label={`Loading ${title.toLowerCase()}`} />
      ) : error ? (
        <p className="dash-error">Something went wrong loading {title.toLowerCase()}.</p>
      ) : shown.length === 0 ? (
        <p className="dash-empty">{empty}</p>
      ) : (
        <ul className="dash-items">
          {shown.slice(0, SHOWN).map((milestone) => (
            <Item
              key={milestone.employeeId}
              icon={icon}
              tone={tone}
              title={milestone.name}
              detail={[
                milestone.years && `${milestone.years} year${milestone.years === 1 ? "" : "s"}`,
                formatDay(milestone.date),
                awayLabel(milestone.daysAway),
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          ))}
        </ul>
      )}
      {shown.length > SHOWN && <p className="dash-muted">{shown.length - SHOWN} more.</p>}
    </Panel>
  );
}

/** Approved leave that falls in the week of the day shown. */
export function OnLeaveThisWeek({ requests, day, loading, error }) {
  const { data: employees = [], isLoading: loadingEmployees } = useEmployees();
  const week = weekOf(day);
  const away = requests
    .filter(
      (request) =>
        request.status === LeaveStatus.APPROVED &&
        dateOnly(request.startDate) <= week.to &&
        dateOnly(request.endDate) >= week.from
    )
    .sort((a, b) => dateOnly(a.startDate).localeCompare(dateOnly(b.startDate)));

  let body;
  if (loading || (away.length > 0 && loadingEmployees)) {
    body = <ListSkeleton rows={2} label="Loading who is on leave" />;
  } else if (error) {
    body = <p className="dash-error">Something went wrong loading the leave requests.</p>;
  } else {
    body = (
      <ul className="dash-items">
        {away.length === 0 ? (
          <Item
            icon="checkCircle"
            tone="green"
            title="No approved leave"
            detail={`Week of ${formatDay(week.from)}. Pending requests are not counted.`}
          />
        ) : (
          away
            .slice(0, SHOWN)
            .map((request) => (
              <Item
                key={request.id}
                icon="calendar"
                tone="orange"
                title={nameOf(employees, request.employeeId, (e) => e.fullName)}
                detail={formatRange(dateOnly(request.startDate), dateOnly(request.endDate))}
              />
            ))
        )}
      </ul>
    );
  }

  return (
    <Panel title="On leave this week" icon="users">
      {body}
      {away.length > SHOWN && <p className="dash-muted">{away.length - SHOWN} more.</p>}
      <Link to="/leave-requests" className="dash-link">
        View leave requests <span aria-hidden="true">→</span>
      </Link>
    </Panel>
  );
}
