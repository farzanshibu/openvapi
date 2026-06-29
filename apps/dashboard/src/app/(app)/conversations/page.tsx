"use client";

import { useRouter } from "next/navigation";
import { Badge, Card, CardContent, DataTable } from "@openvapi/ui";
import type { Call } from "@openvapi/sdk";

import { useCalls } from "@/hooks/use-calls";

export default function ConversationsPage() {
  const router = useRouter();
  const { data: calls, isLoading } = useCalls();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Conversations</h1>
      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <DataTable<Call>
              rows={calls ?? []}
              getRowKey={(c) => c.id}
              onRowClick={(c) => router.push(`/conversations/${c.id}`)}
              empty="No conversations yet."
              pageSize={10}
              columns={[
                { key: "room_name", header: "Room" },
                {
                  key: "status",
                  header: "Status",
                  cell: (c) => <Badge variant="secondary">{c.status}</Badge>,
                },
                {
                  key: "duration_seconds",
                  header: "Duration",
                  cell: (c) =>
                    c.duration_seconds != null
                      ? `${c.duration_seconds}s`
                      : "—",
                },
                {
                  key: "started_at",
                  header: "Started",
                  cell: (c) =>
                    c.started_at
                      ? new Date(c.started_at).toLocaleString()
                      : "—",
                },
              ]}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
