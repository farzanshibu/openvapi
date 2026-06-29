// Types mirror the FastAPI control plane (apps/api) EXACTLY: snake_case JSON
// field names and the same enum literals. These are hand-written and
// authoritative — the API is the source of truth. (Codegen via
// openapi-typescript is optional once an OpenAPI schema is published; it must
// reproduce these shapes.)

// ---------- Enums ----------

export type DocumentStatus = "pending" | "processing" | "ready" | "failed";

export type CallStatus = "active" | "completed" | "failed";

export type MessageRole = "user" | "assistant" | "system" | "tool";

export type ChunkStrategy =
  | "fixed"
  | "recursive"
  | "semantic"
  | "parent_child";

// PRD §9 — the four tool types.
export type ToolType = "http" | "database" | "webhook" | "python";

export type UserRole = "owner" | "admin" | "developer" | "viewer";

// ---------- Auth ----------

export interface AuthTokens {
  access_token: string;
  refresh_token?: string;
  token_type: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  organization_name: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface User {
  id: string;
  email: string;
  organization_id: string;
  role: UserRole;
}

// ---------- Agents ----------

export interface Agent {
  id: string;
  organization_id: string;
  name: string;
  instructions: string;
  greeting: string | null;
  llm_provider: string;
  llm_model: string;
  stt_provider: string;
  tts_provider: string;
  voice_id: string | null;
  knowledge_base_id: string | null;
  config: Record<string, unknown>;
}

export interface AgentInput {
  name: string;
  instructions?: string;
  greeting?: string | null;
  llm_provider?: string;
  llm_model?: string;
  stt_provider?: string;
  tts_provider?: string;
  voice_id?: string | null;
  knowledge_base_id?: string | null;
  config?: Record<string, unknown>;
}

// ---------- Knowledge bases ----------

export interface KnowledgeBase {
  id: string;
  organization_id: string;
  name: string;
  embedding_provider: string;
  embedding_model: string;
  chunk_strategy: ChunkStrategy;
  chunk_size: number;
  qdrant_collection: string;
  document_count: number;
}

export interface KnowledgeBaseInput {
  name: string;
  embedding_provider?: string;
  embedding_model?: string;
  chunk_strategy?: ChunkStrategy;
  chunk_size?: number;
}

// ---------- Documents ----------

export interface Document {
  id: string;
  knowledge_base_id: string;
  organization_id: string;
  filename: string;
  source_uri: string;
  status: DocumentStatus;
  error: string | null;
  chunk_count: number;
}

export interface DocumentInput {
  knowledge_base_id: string;
  filename: string;
  source_uri: string;
}

export interface DocumentStatusResult {
  id: string;
  status: DocumentStatus;
  error: string | null;
  chunk_count: number;
}

// Presigned upload handshake: POST /documents/upload-url.
export interface UploadUrlInput {
  knowledge_base_id: string;
  filename: string;
  content_type: string;
}

export interface UploadUrlResult {
  document_id: string;
  upload_url: string;
  key: string;
}

// ---------- Calls ----------

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  tool_call_id: string | null;
  created_at: string;
}

export interface Call {
  id: string;
  organization_id: string;
  agent_id: string;
  room_name: string;
  status: CallStatus;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  messages: Message[];
  // Optional recording, surfaced by the transcript view when present.
  audio_url?: string | null;
}

// LiveKit join credentials minted by the control plane for a test call.
export interface CallStartResult {
  room: string;
  token: string;
  url: string;
  conversation_id: string;
}

// ---------- Search ----------

export interface SearchInput {
  knowledge_base_id: string;
  query: string;
  top_k?: number;
}

export interface SearchResult {
  text: string;
  score: number;
  metadata: Record<string, unknown>;
}

// ---------- Tools (PRD §9 — the four tool types) ----------

export interface ToolDefinition {
  name: string;
  description: string;
  type: ToolType;
  config: Record<string, unknown>;
}

// ---------- Analytics ----------

export interface AnalyticsResponse {
  total_calls: number;
  total_duration_seconds: number;
  average_duration_seconds: number;
  period_start: string;
  period_end: string;
}
