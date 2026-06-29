"use client";

import { useParams } from "next/navigation";
import { z } from "zod";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  Textarea,
} from "@openvapi/ui";

import { useAgent, useUpdateAgent } from "@/hooks/use-agents";
import { AgentBuilderForm } from "@/components/agent-builder-form";

const schema = z.object({
  instructions: z.string(),
  greeting: z.string(),
});
type Values = z.infer<typeof schema>;

export default function BehaviorPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const { data: agent } = useAgent(agentId);
  const update = useUpdateAgent(agentId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Behavior</CardTitle>
      </CardHeader>
      <CardContent>
        <AgentBuilderForm<Values>
          schema={schema}
          defaultValues={{ instructions: "", greeting: "" }}
          values={
            agent
              ? {
                  instructions: agent.instructions,
                  greeting: agent.greeting ?? "",
                }
              : undefined
          }
          pending={update.isPending}
          onSave={(values) =>
            update.mutate({
              instructions: values.instructions,
              // Empty greeting clears it (agent waits for the caller to speak first).
              greeting: values.greeting.trim() ? values.greeting : null,
            })
          }
        >
          {(form) => (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <Label htmlFor="greeting">First message</Label>
                <Textarea
                  id="greeting"
                  rows={2}
                  placeholder="Hi! Thanks for calling. How can I help you today?"
                  {...form.register("greeting")}
                />
                <p className="text-sm text-muted-foreground">
                  Spoken as soon as the call connects. Leave blank to let the
                  caller speak first.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="instructions">System prompt</Label>
                <Textarea
                  id="instructions"
                  rows={8}
                  placeholder="You are a helpful voice assistant…"
                  {...form.register("instructions")}
                />
              </div>
            </div>
          )}
        </AgentBuilderForm>
      </CardContent>
    </Card>
  );
}
