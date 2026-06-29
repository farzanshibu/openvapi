import { OpenVapiClient } from "@openvapi/sdk";
import { tokenStore, refreshAccessToken } from "@openvapi/auth";

// Singleton REST client. Reads the browser-exposed base URL and pulls the
// bearer token lazily from the auth store on every request. On a 401 it asks
// the auth package to refresh the access token (single in-flight) and retries
// once with the new token.
export const api = new OpenVapiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000",
  getToken: () => tokenStore.getAccess(),
  onUnauthorized: () => refreshAccessToken(),
});
