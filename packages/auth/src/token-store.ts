// localStorage-backed token store with an external-store subscribe API so
// React can read it via useSyncExternalStore. SSR-safe (guards `window`).
// Pure store: it only persists/clears/reads tokens and notifies subscribers.
// The actual /auth/* network calls live in the app (via the SDK auth resource).

const ACCESS_KEY = "openvapi.access_token";
const REFRESH_KEY = "openvapi.refresh_token";

export interface Tokens {
  access: string | null;
  refresh: string | null;
}

const listeners = new Set<() => void>();
// Stable server snapshot — useSyncExternalStore requires a referentially stable
// value, else it warns and can infinite-loop. One frozen constant, never rebuilt.
const SERVER_SNAPSHOT: Tokens = { access: null, refresh: null };
// Cached snapshot — useSyncExternalStore requires a stable reference between
// renders when nothing changed, so we only rebuild it on mutation.
let snapshot: Tokens = read();

function read(): Tokens {
  if (typeof window === "undefined") return { access: null, refresh: null };
  return {
    access: window.localStorage.getItem(ACCESS_KEY),
    refresh: window.localStorage.getItem(REFRESH_KEY),
  };
}

function emit(): void {
  snapshot = read();
  for (const fn of listeners) fn();
}

export const tokenStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getSnapshot(): Tokens {
    return snapshot;
  },

  // useSyncExternalStore calls this on the server; return a stable empty value.
  getServerSnapshot(): Tokens {
    return SERVER_SNAPSHOT;
  },

  getAccess(): string | null {
    return read().access;
  },

  getRefresh(): string | null {
    return read().refresh;
  },

  // Persist tokens. `refresh` is optional — endpoints like /auth/refresh only
  // rotate the access token, so the existing refresh token is preserved.
  setTokens(access: string, refresh?: string | null): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(ACCESS_KEY, access);
    if (refresh != null) window.localStorage.setItem(REFRESH_KEY, refresh);
    emit();
  },

  clear(): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
    emit();
  },
};
