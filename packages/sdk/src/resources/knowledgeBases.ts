import type { Http } from "../http";
import type { KnowledgeBase, KnowledgeBaseInput } from "../types";

export class KnowledgeBasesResource {
  constructor(private readonly http: Http) {}

  list(): Promise<KnowledgeBase[]> {
    return this.http.get<KnowledgeBase[]>("/knowledge-bases");
  }

  get(id: string): Promise<KnowledgeBase> {
    return this.http.get<KnowledgeBase>(`/knowledge-bases/${id}`);
  }

  create(input: KnowledgeBaseInput): Promise<KnowledgeBase> {
    return this.http.post<KnowledgeBase>("/knowledge-bases", input);
  }

  update(
    id: string,
    input: Partial<KnowledgeBaseInput>,
  ): Promise<KnowledgeBase> {
    return this.http.put<KnowledgeBase>(`/knowledge-bases/${id}`, input);
  }

  remove(id: string): Promise<void> {
    return this.http.delete<void>(`/knowledge-bases/${id}`);
  }
}
