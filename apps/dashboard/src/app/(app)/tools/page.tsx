"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openvapi/ui";

import { useAgents } from "@/hooks/use-agents";
import { useTools } from "@/hooks/use-tools";

// Tools are owned per-agent (GET/PUT /tools/{agent_id}). Pick an agent, then
// view/create its tools.
export default function ToolsPage() {
  const { data: agents } = useAgents();
  const [agentId, setAgentId] = useState<string>("");
  const { data: tools, isLoading } = useTools(agentId);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Tools</h1>

      <div className="flex max-w-sm flex-col gap-2">
        <Label htmlFor="agent">Agent</Label>
        <Select value={agentId} onValueChange={setAgentId}>
          <SelectTrigger id="agent">
            <SelectValue placeholder="Select an agent" />
          </SelectTrigger>
          <SelectContent>
            {(agents ?? []).map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {agentId ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Tools for this agent</CardTitle>
              <Button asChild size="sm">
                <Link href={`/tools/new?agent=${agentId}`}>New tool</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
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
      ) : (
        <p className="text-sm text-muted-foreground">
          Select an agent to manage its tools.
        </p>
      )}
    </div>
  );
}
