"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openvapi/ui";

import { useAgent, useUpdateAgent } from "@/hooks/use-agents";
import { useKnowledgeBases } from "@/hooks/use-knowledge-bases";

// Radix Select can't take an empty-string value, so "none" uses a sentinel.
const NONE = "__none__";

export default function AgentKnowledgePage() {
  const { agentId } = useParams<{ agentId: string }>();
  const { data: agent } = useAgent(agentId);
  const { data: kbs } = useKnowledgeBases();
  const update = useUpdateAgent(agentId);

  // Local selection seeded from the agent; persisted on Save.
  const [selected, setSelected] = useState<string | null>(null);
  const current = selected ?? agent?.knowledge_base_id ?? NONE;

  const save = () => {
    update.mutate({
      knowledge_base_id: current === NONE ? null : current,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Knowledge</CardTitle>
        <CardDescription>
          Attach a knowledge base to ground this agent&apos;s answers.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="kb">Knowledge base</Label>
          <Select value={current} onValueChange={(v) => setSelected(v)}>
            <SelectTrigger id="kb">
              <SelectValue placeholder="None" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>None</SelectItem>
              {(kbs ?? []).map((kb) => (
                <SelectItem key={kb.id} value={kb.id}>
                  {kb.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={save} disabled={update.isPending}>
            {update.isPending ? "Saving…" : "Save"}
          </Button>
          <Link href="/knowledge" className="text-sm underline">
            Manage knowledge bases →
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
