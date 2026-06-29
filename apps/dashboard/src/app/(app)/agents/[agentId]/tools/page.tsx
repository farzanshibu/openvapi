"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@openvapi/ui";

import { useTools } from "@/hooks/use-tools";

// Built-in tools every agent always has — defined in the worker (OpenVapiAgent), not the
// DB tool list, so they're surfaced here as read-only defaults rather than editable cards.
const BUILTIN_TOOLS = [
  {
    name: "end_call",
    description: "Hangs up the call when the conversation is finished.",
  },
  {
    name: "search_knowledge_base",
    description:
      "Searches the agent's attached knowledge base. Active only when a knowledge base is set.",
  },
];

export default function AgentToolsPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const { data: tools, isLoading } = useTools(agentId);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Tools</CardTitle>
          <Button asChild size="sm">
            <Link href={`/tools/new?agent=${agentId}`}>New tool</Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Default
          </p>
          {BUILTIN_TOOLS.map((tool) => (
            <div
              key={tool.name}
              className="flex items-center justify-between rounded-md border border-dashed p-3 text-sm"
            >
              <div className="flex flex-col">
                <span className="font-medium">{tool.name}</span>
                <span className="text-xs text-muted-foreground">
                  {tool.description}
                </span>
              </div>
              <Badge variant="outline">Built-in</Badge>
            </div>
          ))}
          <p className="mt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Custom
          </p>
        </div>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (tools ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No tools yet for this agent.
          </p>
        ) : (
          (tools ?? []).map((tool, i) => (
            <Link
              key={`${tool.name}-${i}`}
              href={`/tools/${i}?agent=${agentId}`}
              className="flex items-center justify-between rounded-md border p-3 text-sm hover:bg-accent"
            >
              <span>{tool.name || "Untitled tool"}</span>
              <Badge variant="secondary">{tool.type}</Badge>
            </Link>
          ))
        )}
      </CardContent>
    </Card>
  );
}
