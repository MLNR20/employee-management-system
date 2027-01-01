// A sign-in as the page sees it. Both tokens are in HttpOnly cookies that scripts cannot read, so the page
// holds none. localStorage keeps just who is signed in, which is not a secret: it survives a reload and tells
// every tab when the session changes.

export const createSessionStore = ({ key }) => ({
  /** Notes who is signed in, from the `user` the server answers a sign-in or renewal with. */
  signIn(user) {
    localStorage.setItem(key, user?.id ?? "signed-in");
  },

  clear() {
    localStorage.removeItem(key);
  },

  /** Who is signed in, or null. */
  getUserId: () => localStorage.getItem(key),

  /** Calls `listener` when another tab changes who is signed in. Returns how to stop listening. */
  subscribe(listener) {
    const onStorage = (event) => {
      // A null key means all of storage was cleared.
      if (event.key === null || event.key === key) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  },
});
