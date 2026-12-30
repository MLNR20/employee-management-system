/** "just now", "5 min ago", "3 h ago", "2 d ago"; older than a week shows the date. */
export function timeAgo(date) {
  if (!date) return "";
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d ago`;
  return date.toLocaleDateString();
}

/** One notification in the bell's dropdown or on the Notifications page. Clicking an unread one marks it read. */
export default function NotificationItem({ notification, onRead }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => !notification.isRead && onRead(notification.id)}
        className={`w-full text-left px-4 py-3 flex gap-3 hover:bg-gray-50 ${notification.isRead ? "" : "bg-blue-50/50"}`}
      >
        <span
          aria-hidden="true"
          className={`mt-1.5 w-2 h-2 shrink-0 rounded-full ${notification.isRead ? "bg-transparent" : "bg-blue-600"}`}
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={`text-sm truncate ${notification.isRead ? "text-gray-700" : "font-semibold text-gray-900"}`}>
              {notification.title}
            </span>
            <span className="shrink-0 text-xs text-gray-400" title={notification.dateCreated?.toLocaleString()}>
              {timeAgo(notification.dateCreated)}
            </span>
          </span>
          {notification.subtitle && <span className="block text-xs text-gray-500 truncate">{notification.subtitle}</span>}
          {notification.body && <span className="block mt-1 text-sm text-gray-600 break-words">{notification.body}</span>}
        </span>
      </button>
    </li>
  );
}
