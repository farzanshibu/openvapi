"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { User } from "@openvapi/sdk";

import { authClient } from "./client";
import { tokenStore } from "./token-store";

export interface UseAuth {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    organizationName: string,
  ) => Promise<void>;
  logout: () => void;
}

export function useAuth(): UseAuth {
  const tokens = useSyncExternalStore(
    tokenStore.subscribe,
    tokenStore.getSnapshot,
    tokenStore.getServerSnapshot,
  );
  const [user, setUser] = useState<User | null>(null);

  // Whenever an access token is present and we don't have the profile yet,
  // resolve GET /auth/me. Clears the cached user when the token goes away.
  useEffect(() => {
    let cancelled = false;
    if (!tokens.access) {
      setUser(null);
      return;
    }
    if (user) return;
    authClient()
      .auth.me()
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .catch(() => {
        // Token rejected by /auth/me — drop it so guards redirect to /login.
        if (!cancelled) tokenStore.clear();
      });
    return () => {
      cancelled = true;
    };
  }, [tokens.access, user]);

  const login = useCallback(async (email: string, password: string) => {
    const t = await authClient().auth.login({ email, password });
    tokenStore.setTokens(t.access_token, t.refresh_token ?? null);
    const u = await authClient().auth.me();
    setUser(u);
  }, []);

  const register = useCallback(
    async (email: string, password: string, organizationName: string) => {
      const t = await authClient().auth.register({
        email,
        password,
        organization_name: organizationName,
      });
      tokenStore.setTokens(t.access_token, t.refresh_token ?? null);
      const u = await authClient().auth.me();
      setUser(u);
    },
    [],
  );

  const logout = useCallback(() => {
    setUser(null);
    tokenStore.clear();
  }, []);

  return {
    user,
    token: tokens.access,
    isAuthenticated: tokens.access !== null,
    login,
    register,
    logout,
  };
}
