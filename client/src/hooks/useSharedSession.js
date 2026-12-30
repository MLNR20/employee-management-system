import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Who is signed in, kept the same in every tab: signing out, or in, in another tab applies here at once.
 *
 * @param {Object} session
 * @param {() => string | null} session.getUserId
 * @param {(listener: () => void) => () => void} session.subscribe
 * @param {() => void} forget drops the previous user's cached data
 * @returns {[string | null, (userId: string | null) => void]} the user, and how to set it from this tab
 */
export function useSharedSession({ getUserId, subscribe }, forget) {
  const [userId, setUserId] = useState(getUserId);
  const shown = useRef(userId);

  const show = useCallback(
    (next) => {
      // Renewed tokens change storage without changing who is signed in.
      if (next === shown.current) return;
      shown.current = next;
      forget();
      setUserId(next);
    },
    [forget]
  );

  useEffect(() => subscribe(() => show(getUserId())), [getUserId, subscribe, show]);

  return [userId, show];
}
