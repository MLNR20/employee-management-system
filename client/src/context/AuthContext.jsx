import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authUseCases, setSessionExpiredHandler } from "../container";
import { useSharedSession } from "../hooks/useSharedSession";

const AuthContext = createContext(null);

const session = { getUserId: authUseCases.getSessionUserId, subscribe: authUseCases.onSessionChange };

/**
 * Single source of truth for who is signed in. Holds whether a session exists,
 * loads the current administrator, and owns login, logout and session expiry,
 * so components never touch tokens or the cache to sign in or out. Every tab shares the one session.
 * Must render inside the Router and the QueryClientProvider.
 */
export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const forget = useCallback(() => queryClient.clear(), [queryClient]);
  const [userId, showUser] = useSharedSession(session, forget);
  const isAuthenticated = userId !== null;

  const { data: administrator = null, isLoading } = useQuery({
    queryKey: ["me", userId],
    queryFn: authUseCases.getCurrentAdministrator,
    enabled: isAuthenticated,
    staleTime: Infinity,
  });

  // The API client calls this when the refresh token can no longer renew the session.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      showUser(null);
      navigate("/login", { replace: true });
    });
  }, [navigate, showUser]);

  const login = useCallback(
    async (credentials) => {
      await authUseCases.login(credentials);
      queryClient.clear(); // never show the previous user's cached data
      showUser(authUseCases.getSessionUserId());
    },
    [queryClient, showUser]
  );

  const logout = useCallback(async () => {
    const revoked = authUseCases.logout(); // the local session is already gone when this returns
    showUser(null);
    await revoked;
  }, [showUser]);

  const value = useMemo(
    () => ({ administrator, isAuthenticated, isLoading, login, logout }),
    [administrator, isAuthenticated, isLoading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
