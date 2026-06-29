import { Http, type ClientOptions } from "./http";
import { AuthResource } from "./resources/auth";
import { AgentsResource } from "./resources/agents";
import { KnowledgeBasesResource } from "./resources/knowledgeBases";
import { DocumentsResource } from "./resources/documents";
import { CallsResource } from "./resources/calls";
import { AnalyticsResource } from "./resources/analytics";
import { SearchResource } from "./resources/search";
import { ToolsResource } from "./resources/tools";

export type { ClientOptions } from "./http";
export { ApiError } from "./http";
export * from "./types";

export class OpenVapiClient {
  readonly auth: AuthResource;
  readonly agents: AgentsResource;
  readonly knowledgeBases: KnowledgeBasesResource;
  readonly documents: DocumentsResource;
  readonly calls: CallsResource;
  readonly analytics: AnalyticsResource;
  readonly search: SearchResource;
  readonly tools: ToolsResource;

  constructor(options: ClientOptions) {
    const http = new Http(options);
    this.auth = new AuthResource(http);
    this.agents = new AgentsResource(http);
    this.knowledgeBases = new KnowledgeBasesResource(http);
    this.documents = new DocumentsResource(http);
    this.calls = new CallsResource(http);
    this.analytics = new AnalyticsResource(http);
    this.search = new SearchResource(http);
    this.tools = new ToolsResource(http);
  }
}
