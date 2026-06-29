"use client";

import { useMutation, useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export function useCalls() {
  return useQuery({
    queryKey: queryKeys.calls.all,
    queryFn: () => api.calls.list(),
  });
}

export function useCall(id: string) {
  return useQuery({
    queryKey: queryKeys.calls.detail(id),
    queryFn: () => api.calls.get(id),
    enabled: Boolean(id),
  });
}

// Mints a LiveKit room + join token for the in-browser test call widget.
export function useTestCallToken() {
  return useMutation({
    mutationFn: (vars: { agentId: string; backgroundSound?: string | null }) =>
      api.calls.start(vars.agentId, vars.backgroundSound),
  });
}
