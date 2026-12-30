import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import NotificationItem from "./NotificationItem";
import SidebarIcon from "./SidebarIcon";
import { useNotifications } from "../hooks/useNotifications";

/**
 * The bell: an unread badge, and a dropdown of the latest notifications that updates live. By default it is the
 * administrators' navbar bell; the employee portal passes `useData={usePortalNotifications}` for its own, and
 * `allPath`, the page that lists every notification.
 * `useData` is a hook, so a given bell must always be given the same one.
 */
export default function NotificationBell({ useData = useNotifications, allPath = "/notifications" }) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef(null);
  const { unreadCount, notifications, isLoading, isError, markAsRead, markAllAsRead } = useData({ open });

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (wrapper.current && !wrapper.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const badge = unreadCount > 9 ? "9+" : String(unreadCount);

  return (
    <div className="relative" ref={wrapper}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-haspopup="true"
        aria-expanded={open}
        className="relative p-2 text-gray-500 rounded-lg hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-200"
      >
        <SidebarIcon name="bell" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[1.1rem] h-[1.1rem] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[0.65rem] font-semibold leading-none">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-700">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllAsRead()}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {isLoading && <p className="px-4 py-6 text-sm text-center text-gray-500">Loading…</p>}
            {isError && <p className="px-4 py-6 text-sm text-center text-red-600">Could not load notifications.</p>}
            {!isLoading && !isError && notifications.length === 0 && (
              <p className="px-4 py-6 text-sm text-center text-gray-500">You're all caught up.</p>
            )}

            <ul className="divide-y divide-gray-100">
              {notifications.map((notification) => (
                <NotificationItem key={notification.id} notification={notification} onRead={markAsRead} />
              ))}
            </ul>
          </div>

          <Link
            to={allPath}
            onClick={() => setOpen(false)}
            className="block px-4 py-3 text-sm font-medium text-center text-blue-600 border-t border-gray-200 hover:bg-gray-50"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
