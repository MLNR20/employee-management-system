import { Link } from "react-router-dom";
import { useEmployees } from "../../hooks/useEntities";
import { LeaveStatus, dateOnly } from "../../domain/leave/Leave";
import { formatDay, formatRange, upcomingEvents, weekOf } from "../../domain/dashboard/overview";
import { nameOf } from "../../resources/shared";
import SidebarIcon from "../SidebarIcon";
import { ListSkeleton } from "../Skeleton";

const SHOWN = 6;

const eventLooks = {
  cutoff: { icon: "banknotes", tone: "green" },
  thirteenth: { icon: "banknotes", tone: "green" },
  anniversary: { icon: "award", tone: "purple" },
  newHire: { icon: "userPlus", tone: "blue" },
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

export function ComingUp({ today }) {
  const { data: employees = [], isLoading } = useEmployees();

  return (
    <Panel title="Coming up" icon="calendar">
      {isLoading ? (
        <ListSkeleton rows={3} label="Loading what is coming up" />
      ) : (
        <ul className="dash-items">
          {upcomingEvents({ today, employees }).map((event) => (
            <Item key={event.kind} {...eventLooks[event.kind]} title={event.title} detail={event.detail} />
          ))}
        </ul>
      )}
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
