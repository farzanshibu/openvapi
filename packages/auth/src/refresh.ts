import { authClient } from "./client";
import { tokenStore } from "./token-store";

// Single in-flight refresh: concurrent callers (e.g. several requests racing a
// 401) share one POST /auth/refresh and the resulting new access token.
let inFlight: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const refresh = tokenStore.getRefresh();
      if (!refresh) return null;
      const tokens = await authClient().auth.refresh(refresh);
      tokenStore.setTokens(tokens.access_token, tokens.refresh_token ?? null);
      return tokens.access_token;
    } catch {
      // Refresh failed (expired/invalid) — drop credentials so guards bounce
      // the user back to /login.
      tokenStore.clear();
      return null;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}
