"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { uploadDocument } from "@/lib/document-upload";

export function useDocuments(kbId: string) {
  return useQuery({
    queryKey: queryKeys.documents.list(kbId),
    queryFn: () => api.documents.list(kbId),
    enabled: Boolean(kbId),
    // Cheap polling so freshly-uploaded docs flip pending -> ready in the table.
    refetchInterval: (query) => {
      const docs = query.state.data;
      const pending = docs?.some(
        (d) => d.status === "pending" || d.status === "processing",
      );
      return pending ? 3000 : false;
    },
  });
}

export function useUploadDocument(kbId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      onProgress,
    }: {
      file: File;
      onProgress?: (fraction: number) => void;
    }) => uploadDocument(kbId, file, onProgress),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.documents.list(kbId) }),
  });
}

// Ingest a web page by URL into this KB.
export function useAddWebsite(kbId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (url: string) => api.documents.createWebsite(kbId, url),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.documents.list(kbId) }),
  });
}
