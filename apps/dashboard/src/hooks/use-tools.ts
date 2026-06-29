"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ToolDefinition } from "@openvapi/sdk";

import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

// Tools are a list owned by an agent (GET/PUT /tools/{agent_id}).
export function useTools(agentId: string) {
  return useQuery({
    queryKey: queryKeys.tools.list(agentId),
    queryFn: () => api.tools.list(agentId),
    enabled: Boolean(agentId),
  });
}

// Replaces the agent's whole tool list (PUT /tools/{agent_id}).
export function useSaveTools(agentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tools: ToolDefinition[]) => api.tools.set(agentId, tools),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.tools.list(agentId) }),
  });
}

export function useValidateTool() {
  return useMutation({
    mutationFn: (tool: ToolDefinition) => api.tools.validate(tool),
  });
}
