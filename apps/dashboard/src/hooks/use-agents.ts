"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { AgentInput } from "@openvapi/sdk";

import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export function useAgents() {
  return useQuery({
    queryKey: queryKeys.agents.all,
    queryFn: () => api.agents.list(),
  });
}

export function useAgent(id: string) {
  return useQuery({
    queryKey: queryKeys.agents.detail(id),
    queryFn: () => api.agents.get(id),
    enabled: Boolean(id),
  });
}

export function useCreateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AgentInput) => api.agents.create(input),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.agents.all }),
  });
}

export function useUpdateAgent(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<AgentInput>) => api.agents.update(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.agents.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.agents.all });
    },
  });
}
