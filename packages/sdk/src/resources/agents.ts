import type { Http } from "../http";
import type { Agent, AgentInput } from "../types";

export class AgentsResource {
  constructor(private readonly http: Http) {}

  list(): Promise<Agent[]> {
    return this.http.get<Agent[]>("/agents");
  }

  get(id: string): Promise<Agent> {
    return this.http.get<Agent>(`/agents/${id}`);
  }

  create(input: AgentInput): Promise<Agent> {
    return this.http.post<Agent>("/agents", input);
  }

  update(id: string, input: Partial<AgentInput>): Promise<Agent> {
    return this.http.put<Agent>(`/agents/${id}`, input);
  }
}
