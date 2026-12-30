// CRA inlines REACT_APP_* at build time.

// The API is called through the web app's own address ("/api"), so the refresh cookie is never a
// third-party one. In development src/setupProxy.js forwards it; on Render a rewrite rule does.
export const API_BASE_URL = process.env.REACT_APP_API_URL || "/api";

// Live notifications connect to the API directly (they send the access token, not the cookie), because a
// rewrite rule does not carry WebSockets.
export const SOCKET_URL =
  process.env.REACT_APP_SOCKET_URL || (/^https?:/.test(API_BASE_URL) ? API_BASE_URL : "http://localhost:8080");
