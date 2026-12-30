import { SessionExpiredError } from "../../domain/errors";

// Web Locks make tabs take turns. Without them (old browsers, plain http on another machine's address)
// only the requests of this tab are serialised.
const withLock = (name, work) => (navigator.locks ? navigator.locks.request(name, work) : work());

/**
 * Sends the access token with every request of `client`, and renews it with the refresh cookie when there
 * is none yet (a new tab or a reload) or the server turns it down.
 *
 * @param {import("axios").AxiosInstance} client
 * @param {Object} options
 * @param {ReturnType<import("../storage/sessionStore").createSessionStore>} options.store
 * @param {import("axios").AxiosInstance} options.publicClient for the refresh call; it must have no interceptors
 * @param {string} options.refreshPath
 * @param {() => void} options.onExpired the session can no longer be renewed
 * @returns {{renew: (staleToken?: string) => Promise<string>, accessToken: () => Promise<string | null>}}
 *   `renew` gets a new access token in place of `staleToken`; `accessToken` the current one, renewing if needed
 */
export function attachSession(client, { store, publicClient, refreshPath, onExpired }) {
  let pending = null;

  const refresh = async (staleToken) => {
    const current = store.getAccessToken();
    if (current && current !== staleToken) return current; // already renewed

    if (!store.getUserId()) throw new SessionExpiredError();

    let data;
    try {
      ({ data } = await publicClient.post(refreshPath)); // the cookie goes with it
    } catch (error) {
      // Only a refusal ends the session. A server that is down or starting up does not.
      if (error.response?.status === 401) throw new SessionExpiredError();
      throw error;
    }

    if (!store.getUserId()) throw new SessionExpiredError(); // signed out while the server was answering

    store.setAccessToken(data.token);
    return data.token;
  };

  // Refresh tokens rotate and using a replaced one ends the session, so tabs take turns.
  const renew = async (staleToken) => {
    pending ??= withLock(`session:${refreshPath}`, () => refresh(staleToken)).finally(() => {
      pending = null;
    });
    try {
      return await pending;
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        store.clear();
        onExpired();
      }
      throw error;
    }
  };

  const accessToken = async () => store.getAccessToken() ?? (store.getUserId() ? renew() : null);

  client.interceptors.request.use(async (config) => {
    const token = await accessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const original = error.config;
      if (error.response?.status !== 401 || !original || original._retried) return Promise.reject(error);

      original._retried = true;
      const sent = String(original.headers.Authorization ?? "").split(" ")[1];
      original.headers.Authorization = `Bearer ${await renew(sent)}`;
      return client(original);
    }
  );

  return { renew, accessToken };
}
