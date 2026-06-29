"use client";

import { useParams } from "next/navigation";
import { z } from "zod";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@openvapi/ui";

import { useAgent, useUpdateAgent } from "@/hooks/use-agents";
import { AgentBuilderForm, FieldError } from "@/components/agent-builder-form";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
});
type Values = z.infer<typeof schema>;

export default function IdentityPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const { data: agent } = useAgent(agentId);
  const update = useUpdateAgent(agentId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Identity</CardTitle>
      </CardHeader>
      <CardContent>
        <AgentBuilderForm<Values>
          schema={schema}
          defaultValues={{ name: "" }}
          values={agent ? { name: agent.name } : undefined}
          pending={update.isPending}
          onSave={(values) => update.mutate({ name: values.name })}
        >
          {(form) => (
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                placeholder="Support agent"
                {...form.register("name")}
              />
              <FieldError message={form.formState.errors.name?.message} />
            </div>
          )}
        </AgentBuilderForm>
      </CardContent>
    </Card>
  );
}
