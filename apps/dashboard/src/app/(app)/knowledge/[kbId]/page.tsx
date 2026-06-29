"use client";

import { useParams } from "next/navigation";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
} from "@openvapi/ui";
import type { Document } from "@openvapi/sdk";

import { useDocuments } from "@/hooks/use-documents";
import { DocumentUpload } from "@/components/document-upload";

export default function KnowledgeBasePage() {
  const { kbId } = useParams<{ kbId: string }>();
  const { data: docs, isLoading } = useDocuments(kbId);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Documents</h1>

      <DocumentUpload kbId={kbId} />

      <Card>
        <CardHeader>
          <CardTitle>Files</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <DataTable<Document>
              rows={docs ?? []}
              getRowKey={(d) => d.id}
              empty="No documents uploaded yet."
              pageSize={10}
              columns={[
                { key: "filename", header: "Filename" },
                {
                  key: "status",
                  header: "Status",
                  cell: (d) => <Badge variant="secondary">{d.status}</Badge>,
                },
                {
                  key: "chunk_count",
                  header: "Chunks",
                  cell: (d) => String(d.chunk_count),
                },
                {
                  key: "error",
                  header: "Error",
                  sortable: false,
                  cell: (d) =>
                    d.error ? (
                      <span className="text-destructive">{d.error}</span>
                    ) : (
                      "—"
                    ),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
