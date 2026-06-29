"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { KnowledgeBaseInput } from "@openvapi/sdk";

import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export function useKnowledgeBases() {
  return useQuery({
    queryKey: queryKeys.knowledgeBases.all,
    queryFn: () => api.knowledgeBases.list(),
  });
}

export function useKnowledgeBase(id: string) {
  return useQuery({
    queryKey: queryKeys.knowledgeBases.detail(id),
    queryFn: () => api.knowledgeBases.get(id),
    enabled: Boolean(id),
  });
}

export function useCreateKnowledgeBase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: KnowledgeBaseInput) =>
      api.knowledgeBases.create(input),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.knowledgeBases.all }),
  });
}

export function useDeleteKnowledgeBase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.knowledgeBases.remove(id),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.knowledgeBases.all }),
  });
}
