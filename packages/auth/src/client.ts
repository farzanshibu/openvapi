import { OpenVapiClient } from "@openvapi/sdk";

import { tokenStore } from "./token-store";

// `process` is injected by the bundler (Next inlines NEXT_PUBLIC_* at build);
// the auth package is built standalone without @types/node, so declare the
// narrow shape we read here.
declare const process:
  | { env?: Record<string, string | undefined> }
  | undefined;

// A singleton SDK client used by the auth flow (login/register/refresh/me).
// It reads the access token from the store on every request. Auth deliberately
// owns its own client (rather than importing the dashboard's `lib/api`) to
// avoid a circular dependency: the dashboard client wires refresh THROUGH here.
let cached: OpenVapiClient | null = null;

export function authClient(): OpenVapiClient {
  if (cached) return cached;
  const baseUrl =
    (typeof process !== "undefined"
      ? process?.env?.NEXT_PUBLIC_API_BASE_URL
      : undefined) ?? "http://localhost:8000";
  cached = new OpenVapiClient({
    baseUrl,
    getToken: () => tokenStore.getAccess(),
  });
  return cached;
}
