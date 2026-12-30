import { useEffect, useState } from "react";
import NotificationItem from "./NotificationItem";

const pagerClass =
  "px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-60 disabled:cursor-not-allowed";

/**
 * Every notification, newest first, a page at a time. `useData` is useNotificationPage (administrators) or
 * usePortalNotificationPage (employees); a given list must always be given the same one.
 */
export default function NotificationList({ useData }) {
  const [page, setPage] = useState(1);
  const { notifications, total, pageSize, unreadCount, isLoading, isError, markAsRead, markAllAsRead } = useData(page);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  // The list can get shorter while a later page is open.
  useEffect(() => {
    if (!isLoading && !isError && page > pages) setPage(pages);
  }, [isLoading, isError, page, pages]);

  if (isLoading) return <p className="py-6 text-sm text-center text-gray-500">Loading…</p>;
  if (isError) return <p className="py-6 text-sm text-center text-red-600">Could not load notifications.</p>;
  if (total === 0) return <p className="py-6 text-sm text-center text-gray-500">You have no notifications yet.</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <p className="text-sm text-gray-500">{unreadCount > 0 ? `${unreadCount} unread` : "All read"}</p>
        {unreadCount > 0 && (
          <button type="button" onClick={() => markAllAsRead()} className="text-sm font-medium text-blue-600 hover:underline">
            Mark all as read
          </button>
        )}
      </div>

      <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg overflow-hidden">
        {notifications.map((notification) => (
          <NotificationItem key={notification.id} notification={notification} onRead={markAsRead} />
        ))}
      </ul>

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 mt-4">
          <button type="button" className={pagerClass} disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span className="text-sm text-gray-500">
            Page {page} of {pages}
          </span>
          <button type="button" className={pagerClass} disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
