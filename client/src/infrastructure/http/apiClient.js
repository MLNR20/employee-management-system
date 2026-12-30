import axios from "axios";
import { API_BASE_URL } from "../config/env";
import { tokenStorage } from "../storage/tokenStorage";
import { attachSession } from "./session";

// Authenticated client: attaches the access token and transparently renews it.
export const apiClient = axios.create({ baseURL: API_BASE_URL });

// Unauthenticated client for login/register/refresh. No interceptors, so a
// failing refresh can never trigger another refresh.
export const publicClient = axios.create({ baseURL: API_BASE_URL });

let onSessionExpired = () => {};

/** Lets the app decide what happens when the refresh token is no longer usable. */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

export const { renew: renewAccessToken, accessToken: getAccessToken } = attachSession(apiClient, {
  store: tokenStorage,
  publicClient,
  refreshPath: "/admin/refresh",
  onExpired: () => onSessionExpired(),
});
