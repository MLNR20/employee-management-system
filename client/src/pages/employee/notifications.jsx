import PortalLayout from "../../components/employee/PortalLayout";
import NotificationList from "../../components/NotificationList";
import { usePortalNotificationPage } from "../../hooks/usePortalNotifications";

/** The signed-in employee's notifications in full, opened from the portal's bell. */
export default function EmployeeNotifications() {
  return (
    <PortalLayout crumbs={[{ label: "Notifications" }]}>
      <div className="portal-column">
        <section className="portal-panel" aria-labelledby="notifications-heading">
          <h2 id="notifications-heading" className="portal-panel-title">
            Notifications
          </h2>
          <NotificationList useData={usePortalNotificationPage} />
        </section>
      </div>
    </PortalLayout>
  );
}
