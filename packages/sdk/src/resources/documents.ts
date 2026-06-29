import type { Http } from "../http";
import type {
  Document,
  DocumentInput,
  DocumentStatusResult,
  UploadUrlInput,
  UploadUrlResult,
} from "../types";

export class DocumentsResource {
  constructor(private readonly http: Http) {}

  list(knowledgeBaseId: string): Promise<Document[]> {
    return this.http.get<Document[]>("/documents", {
      knowledge_base_id: knowledgeBaseId,
    });
  }

  create(input: DocumentInput): Promise<Document> {
    return this.http.post<Document>("/documents", input);
  }

  // Ingest a web page by URL — the API fetches and extracts its text.
  createWebsite(knowledgeBaseId: string, url: string): Promise<Document> {
    return this.http.post<Document>("/documents/website", {
      knowledge_base_id: knowledgeBaseId,
      url,
    });
  }

  // Step 1 of the presigned upload flow: ask the API for a PUT target.
  uploadUrl(input: UploadUrlInput): Promise<UploadUrlResult> {
    return this.http.post<UploadUrlResult>("/documents/upload-url", input);
  }

  // Step 3: kick off chunking/embedding once the object is in storage.
  ingest(id: string): Promise<Document> {
    return this.http.post<Document>(`/documents/${id}/ingest`);
  }

  status(id: string): Promise<DocumentStatusResult> {
    return this.http.get<DocumentStatusResult>(`/documents/${id}/status`);
  }
}
