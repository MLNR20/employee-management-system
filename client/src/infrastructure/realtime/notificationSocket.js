import { io } from "socket.io-client";
import { SOCKET_URL } from "../config/env";
import { getAccessToken, renewAccessToken } from "../http/apiClient";
import { Notification } from "../../domain/notification/Notification";

/**
 * Listens for notifications the server pushes over Socket.IO.
 *
 * @param {Object} handlers
 * @param {(notification: Notification) => void} handlers.onNew called for each notification raised while connected
 * @param {() => Promise<string|null>} [handlers.getToken] where to get the token (default: the administrator's); the
 *   employee portal passes the employee token
 * @param {(staleToken: string) => Promise<unknown>} [handlers.renewToken] renews the session when the server
 *   turns the token down, matching getToken
 * @param {() => void} [handlers.onTicketChange] called when a ticket this person can see has a new status
 * @param {() => void} [handlers.onConnect] called on every (re)connection; anything raised while the connection
 *   was down was never pushed, so this is the moment to reload from the API
 * @returns {() => void} stops listening and closes the connection
 */
export function subscribeToNotifications({
  onNew,
  onConnect,
  onTicketChange,
  getToken = getAccessToken,
  renewToken = renewAccessToken,
}) {
  let sent = null;
  let renewed = false;
  let closed = false;
  const socket = io(SOCKET_URL, {
    // A function, so a reconnect sends the token as it is now, after any refresh.
    auth: async (send) => {
      sent = await Promise.resolve(getToken()).catch(() => null);
      send({ token: sent });
    },
  });

  // The server turns an expired token down, and Socket.IO does not try again by itself after that
  // (socket.active is false): renew the token once and reconnect.
  socket.on("connect_error", async () => {
    if (socket.active || renewed) return;
    renewed = true;
    try {
      await renewToken(sent);
      if (!closed) socket.connect();
    } catch (error) {
      // The session is over or the server is unreachable; the next page load tries again.
    }
  });
  socket.on("connect", () => {
    renewed = false;
  });

  socket.on("notification:new", (raw) => onNew(Notification.fromApi(raw)));
  if (onConnect) socket.on("connect", onConnect);
  if (onTicketChange) socket.on("ticket:changed", onTicketChange);

  return () => {
    closed = true;
    socket.disconnect();
  };
}
