import PageLayout from "../components/PageLayout";
import NotificationList from "../components/NotificationList";
import { useNotificationPage } from "../hooks/useNotifications";

/** The administrators' notifications in full, opened from the navbar bell. */
export default function Notifications() {
  return (
    <PageLayout title="Notifications">
      <NotificationList useData={useNotificationPage} />
    </PageLayout>
  );
}
