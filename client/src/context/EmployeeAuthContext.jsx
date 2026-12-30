import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { employeePortal, setEmployeeSessionExpiredHandler } from "../container";
import { useSharedSession } from "../hooks/useSharedSession";

const EmployeeAuthContext = createContext(null);

// Every query the portal makes lives under this key, so a sign-out can drop all of it at once
// without touching the administrator's cache.
const PORTAL_KEY = ["employee-portal"];

const session = {
  getUserId: () => employeePortal.getSessionUserId(),
  subscribe: (listener) => employeePortal.onSessionChange(listener),
};

/**
 * Single source of truth for the signed-in employee, kept apart from the administrator session
 * (AuthContext) because the two use different tokens. Owns login, logout and session expiry. Every tab shares it.
 * Must render inside the QueryClientProvider.
 */
export function EmployeeAuthProvider({ children }) {
  const queryClient = useQueryClient();
  // Never show this employee's data to the next.
  const forget = useCallback(() => queryClient.removeQueries({ queryKey: PORTAL_KEY }), [queryClient]);
  const [userId, showUser] = useSharedSession(session, forget);
  const isAuthenticated = userId !== null;

  const {
    data: employee = null,
    isLoading,
    error,
  } = useQuery({
    queryKey: [...PORTAL_KEY, "me"],
    queryFn: employeePortal.getMe,
    enabled: isAuthenticated,
    staleTime: Infinity,
    retry: false,
  });

  const endSession = useCallback(() => showUser(null), [showUser]);

  // The portal client calls this when the server rejects the employee's token.
  useEffect(() => {
    setEmployeeSessionExpiredHandler(endSession);
  }, [endSession]);

  // If the token is accepted but there is no such employee, the session is unusable: end it rather than
  // leave a signed-in shell with no one in it. A server that is down is not a reason to sign out.
  const isGone = error?.response?.status === 404;
  useEffect(() => {
    if (isGone) {
      employeePortal.logout();
      endSession();
    }
  }, [isGone, endSession]);

  const login = useCallback(
    async (credentials) => {
      await employeePortal.login(credentials);
      queryClient.removeQueries({ queryKey: PORTAL_KEY });
      showUser(employeePortal.getSessionUserId());
    },
    [queryClient, showUser]
  );

  const logout = useCallback(() => {
    employeePortal.logout();
    endSession();
  }, [endSession]);

  const value = useMemo(
    () => ({ employee, isAuthenticated, isLoading, login, logout }),
    [employee, isAuthenticated, isLoading, login, logout]
  );

  return <EmployeeAuthContext.Provider value={value}>{children}</EmployeeAuthContext.Provider>;
}

export function useEmployeeAuth() {
  const context = useContext(EmployeeAuthContext);
  if (!context) throw new Error("useEmployeeAuth must be used inside <EmployeeAuthProvider>");
  return context;
}
