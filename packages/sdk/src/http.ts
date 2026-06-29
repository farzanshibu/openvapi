export interface ClientOptions {
  baseUrl: string;
  // Returns a bearer token (or null when unauthenticated). Sync or async.
  getToken?: () => string | null | undefined | Promise<string | null | undefined>;
  // Invoked once on a 401 response. Return a fresh token to retry the request
  // with, or null/undefined to surface the 401. Used to wire token refresh.
  onUnauthorized?: () =>
    | string
    | null
    | undefined
    | Promise<string | null | undefined>;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Query = Record<string, string | number | boolean | undefined>;

export class Http {
  constructor(private readonly options: ClientOptions) {}

  get<T>(path: string, query?: Query): Promise<T> {
    return this.request<T>("GET", path, undefined, query);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("POST", path, body);
  }

  patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("PATCH", path, body);
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("PUT", path, body);
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>("DELETE", path);
  }

  // FormData passes through untouched (no JSON Content-Type) for uploads.
  async postForm<T>(path: string, form: FormData): Promise<T> {
    return this.send<T>("POST", path, form, await this.authHeaders());
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Query,
  ): Promise<T> {
    const headers = await this.authHeaders();
    if (body !== undefined) headers["Content-Type"] = "application/json";
    return this.send<T>(
      method,
      path + this.qs(query),
      body === undefined ? undefined : JSON.stringify(body),
      headers,
    );
  }

  private async send<T>(
    method: string,
    path: string,
    body: BodyInit | undefined,
    headers: Record<string, string>,
    retried = false,
  ): Promise<T> {
    const res = await fetch(this.url(path), { method, headers, body });

    // On a 401, give the refresh hook one chance to mint a new token and retry.
    if (res.status === 401 && !retried && this.options.onUnauthorized) {
      const token = await this.options.onUnauthorized();
      if (token) {
        return this.send<T>(
          method,
          path,
          body,
          { ...headers, Authorization: `Bearer ${token}` },
          true,
        );
      }
    }

    const payload = await this.parse(res);
    if (!res.ok) {
      const message =
        (payload as { detail?: string } | undefined)?.detail ??
        `${res.status} ${res.statusText}`;
      throw new ApiError(res.status, message, payload);
    }
    return payload as T;
  }

  private async authHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = { Accept: "application/json" };
    const token = await this.options.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  private async parse(res: Response): Promise<unknown> {
    if (res.status === 204) return undefined;
    const text = await res.text();
    if (!text) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  private url(path: string): string {
    const base = this.options.baseUrl.replace(/\/$/, "");
    return path.startsWith("/") ? base + path : `${base}/${path}`;
  }

  private qs(query?: Query): string {
    if (!query) return "";
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params.set(key, String(value));
    }
    const s = params.toString();
    return s ? `?${s}` : "";
  }
}
