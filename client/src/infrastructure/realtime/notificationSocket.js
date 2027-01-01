import { io } from "socket.io-client";
import { SOCKET_URL } from "../config/env";
import { getSocketTicket } from "../http/apiClient";
import { Notification } from "../../domain/notification/Notification";

/**
 * Listens for notifications the server pushes over Socket.IO.
 *
 * @param {Object} handlers
 * @param {(notification: Notification) => void} handlers.onNew called for each notification raised while connected
 * @param {() => Promise<string>} [handlers.getTicket] where to get a socket ticket (default: the administrator's);
 *   the employee portal passes its own
 * @param {() => void} [handlers.onTicketChange] called when a ticket this person can see has a new status
 * @param {() => void} [handlers.onConnect] called on every (re)connection; anything raised while the connection
 *   was down was never pushed, so this is the moment to reload from the API
 * @returns {() => void} stops listening and closes the connection
 */
export function subscribeToNotifications({
  onNew,
  onConnect,
  onTicketChange,
  getTicket = getSocketTicket,
}) {
  let retried = false;
  const socket = io(SOCKET_URL, {
    // A function, so every connection asks for a new ticket (renewing the session first if it has to).
    auth: async (send) => {
      send({ token: await getTicket().catch(() => null) });
    },
  });

  // Socket.IO does not try again by itself after the server turns a ticket down (socket.active is false).
  socket.on("connect_error", () => {
    if (socket.active || retried) return;
    retried = true;
    socket.connect();
  });
  socket.on("connect", () => {
    retried = false;
  });

  socket.on("notification:new", (raw) => onNew(Notification.fromApi(raw)));
  if (onConnect) socket.on("connect", onConnect);
  if (onTicketChange) socket.on("ticket:changed", onTicketChange);

  return () => {
    retried = true;
    socket.disconnect();
  };
}
