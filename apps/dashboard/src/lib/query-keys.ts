// Centralised TanStack Query keys so invalidation stays consistent.
export const queryKeys = {
  agents: {
    all: ["agents"] as const,
    detail: (id: string) => ["agents", id] as const,
  },
  knowledgeBases: {
    all: ["knowledge-bases"] as const,
    detail: (id: string) => ["knowledge-bases", id] as const,
  },
  documents: {
    list: (kbId: string) => ["documents", kbId] as const,
    status: (id: string) => ["documents", "status", id] as const,
  },
  calls: {
    all: ["calls"] as const,
    detail: (id: string) => ["calls", id] as const,
  },
  tools: {
    list: (agentId: string) => ["tools", agentId] as const,
  },
  analytics: {
    summary: ["analytics"] as const,
  },
} as const;
