import { SessionExpiredError } from "../../domain/errors";

// Web Locks make tabs take turns. Without them (old browsers, plain http on another machine's address)
// only the requests of this tab are serialised.
const withLock = (name, work) => (navigator.locks ? navigator.locks.request(name, work) : work());

/**
 * Keeps the session behind `client` going. The browser sends the access cookie by itself; when the server
 * turns a request down, this renews the session with the refresh cookie and sends the request once more.
 *
 * @param {import("axios").AxiosInstance} client
 * @param {Object} options
 * @param {ReturnType<import("../storage/sessionStore").createSessionStore>} options.store
 * @param {import("axios").AxiosInstance} options.publicClient for the refresh call; it must have no interceptors
 * @param {string} options.refreshPath
 * @param {() => void} options.onExpired the session can no longer be renewed
 * @returns {{renew: () => Promise<void>}}
 */
export function attachSession(client, { store, publicClient, refreshPath, onExpired }) {
  let pending = null;
  let renewals = 0;

  const refresh = async () => {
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

    store.signIn(data.user);
    renewals += 1;
  };

  // Refresh tokens rotate and using a replaced one ends the session, so tabs take turns.
  const renew = async () => {
    pending ??= withLock(`session:${refreshPath}`, refresh).finally(() => {
      pending = null;
    });
    try {
      await pending;
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        store.clear();
        onExpired();
      }
      throw error;
    }
  };

  // Which session each request was sent with, to tell whether it has been renewed since.
  client.interceptors.request.use((config) => {
    config._renewals = renewals;
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const original = error.config;
      if (error.response?.status !== 401 || !original || original._retried) return Promise.reject(error);

      original._retried = true;
      if (original._renewals === renewals) await renew();
      return client(original);
    }
  );

  return { renew };
}
