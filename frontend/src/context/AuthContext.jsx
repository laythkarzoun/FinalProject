import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthContext } from "./authContextValue";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser
} from "../services/authService";
import { clearCsrfToken, setUnauthorizedListener } from "../services/apiClient";
import { useToast } from "../hooks/useToast";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const toast = useToast();
  const userRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    setUnauthorizedListener(() => {
      if (userRef.current) {
        userRef.current = null;
        setUser(null);
        toast.warning("Your session has expired. Please sign in again.");
      }
    });

    return () => {
      setUnauthorizedListener(null);
    };
  }, [toast]);

  const refreshSession = useCallback(async () => {
    try {
      const data = await getCurrentUser();
      setUser(data?.user || null);
      return data?.user || null;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      try {
        const data = await getCurrentUser();
        if (active) {
          setUser(data?.user || null);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    hydrateSession();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await loginUser({ email, password });
    setUser(data.user);
    return data;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    return registerUser({ name, email, password });
  }, []);

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      const result = await logoutUser();
      clearCsrfToken();
      setUser(null);
      return result;
    } finally {
      setIsLoggingOut(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      isLoggingOut,
      login,
      register,
      logout,
      refreshSession
    }),
    [user, isLoading, isLoggingOut, login, register, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
