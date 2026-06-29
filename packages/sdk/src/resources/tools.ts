import type { Http } from "../http";
import type { ToolDefinition } from "../types";

// Tools are stored as a list per agent (GET/PUT /tools/{agent_id}); there is
// no individual tool resource — a save replaces the whole list.
export class ToolsResource {
  constructor(private readonly http: Http) {}

  list(agentId: string): Promise<ToolDefinition[]> {
    return this.http.get<ToolDefinition[]>(`/tools/${agentId}`);
  }

  set(agentId: string, tools: ToolDefinition[]): Promise<ToolDefinition[]> {
    return this.http.put<ToolDefinition[]>(`/tools/${agentId}`, tools);
  }

  validate(tool: ToolDefinition): Promise<ToolDefinition> {
    return this.http.post<ToolDefinition>("/tools/validate", tool);
  }
}
