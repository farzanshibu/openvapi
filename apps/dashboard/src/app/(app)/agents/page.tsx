"use client";

import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@openvapi/ui";

import { useAgents, useCreateAgent } from "@/hooks/use-agents";

export default function AgentsPage() {
  const router = useRouter();
  const { data: agents, isLoading } = useAgents();
  const create = useCreateAgent();

  const newAgent = async () => {
    const agent = await create.mutateAsync({ name: "Untitled agent" });
    router.push(`/agents/${agent.id}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Agents</h1>
        <Button onClick={newAgent} disabled={create.isPending}>
          {create.isPending ? "Creating…" : "New agent"}
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(agents ?? []).map((agent) => (
            <Card
              key={agent.id}
              className="cursor-pointer"
              onClick={() => router.push(`/agents/${agent.id}`)}
            >
              <CardHeader>
                <CardTitle>{agent.name}</CardTitle>
                <CardDescription>
                  {agent.llm_model || "no model set"}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
          {(agents ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No agents yet. Create your first one.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
