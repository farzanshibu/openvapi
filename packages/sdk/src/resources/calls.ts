import type { Http } from "../http";
import type { Call, CallStartResult } from "../types";

export class CallsResource {
  constructor(private readonly http: Http) {}

  // ASSUMPTION: GET /calls lists conversations for the org (used by the
  // conversations table). Not in the minimal documented surface, but the
  // dashboard needs it; harmless if the API adds it.
  list(): Promise<Call[]> {
    return this.http.get<Call[]>("/calls");
  }

  get(id: string): Promise<Call> {
    return this.http.get<Call>(`/calls/${id}`);
  }

  // Mints a LiveKit room + join token for an in-browser test call.
  // backgroundSound (optional): ambient preset for the call — "office" | "cafe" | "city".
  start(
    agentId: string,
    backgroundSound?: string | null,
  ): Promise<CallStartResult> {
    return this.http.post<CallStartResult>("/calls/start", {
      agent_id: agentId,
      background_sound: backgroundSound ?? null,
    });
  }

  end(id: string): Promise<Call> {
    return this.http.post<Call>(`/calls/${id}/end`);
  }
}
