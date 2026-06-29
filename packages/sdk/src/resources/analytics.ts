import type { Http } from "../http";
import type { AnalyticsResponse } from "../types";

export class AnalyticsResource {
  constructor(private readonly http: Http) {}

  get(): Promise<AnalyticsResponse> {
    return this.http.get<AnalyticsResponse>("/analytics");
  }
}
