// A sign-in as the browser holds it. The access token is kept in memory only, and the refresh token is in an
// HttpOnly cookie that scripts cannot read. localStorage holds just who is signed in, which is not a secret:
// it survives a reload and tells every tab when the session changes.

// The claims of a JWT, read without verifying (the server does that). Null when it is not one.
const claimsOf = (token) => {
  try {
    return JSON.parse(window.atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
};
const ownerOf = (token) => claimsOf(token)?.id ?? "signed-in";

export const createSessionStore = ({ key }) => {
  let accessToken = null;
  const getUserId = () => localStorage.getItem(key);

  // Another tab may have signed out, or in as someone else, since the token was issued.
  const getAccessToken = () => {
    if (accessToken && ownerOf(accessToken) !== getUserId()) accessToken = null;
    return accessToken;
  };

  return {
    getAccessToken,

    setAccessToken(token) {
      accessToken = token;
      localStorage.setItem(key, ownerOf(token));
    },

    clear() {
      accessToken = null;
      localStorage.removeItem(key);
    },

    getClaims: () => claimsOf(getAccessToken() ?? ""),

    /** Who is signed in, or null. */
    getUserId,

    /** Calls `listener` when another tab changes who is signed in. Returns how to stop listening. */
    subscribe(listener) {
      const onStorage = (event) => {
        // A null key means all of storage was cleared.
        if (event.key === null || event.key === key) listener();
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
  };
};
