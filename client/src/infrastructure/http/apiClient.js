import axios from "axios";
import { API_BASE_URL } from "../config/env";
import { tokenStorage } from "../storage/tokenStorage";
import { attachSession } from "./session";

// Authenticated client: the session cookies go with each request, and an expired session is renewed.
// withCredentials sends them even when the API is on another origin than the page.
export const apiClient = axios.create({ baseURL: API_BASE_URL, withCredentials: true });

// Unauthenticated client for login/register/refresh. No interceptors, so a
// failing refresh can never trigger another refresh.
export const publicClient = axios.create({ baseURL: API_BASE_URL, withCredentials: true });

/** For the live-notification socket, which the cookies do not reach. */
export const getSocketTicket = async () => (await apiClient.get("/admin/socket-ticket")).data.ticket;

let onSessionExpired = () => {};

/** Lets the app decide what happens when the refresh token is no longer usable. */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

attachSession(apiClient, {
  store: tokenStorage,
  publicClient,
  refreshPath: "/admin/refresh",
  onExpired: () => onSessionExpired(),
});
