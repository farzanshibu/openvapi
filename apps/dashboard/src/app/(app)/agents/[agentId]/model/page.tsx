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
  llm_provider: z.string().min(1, "Provider is required"),
  llm_model: z.string().min(1, "Model is required"),
});
type Values = z.infer<typeof schema>;

export default function ModelPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const { data: agent } = useAgent(agentId);
  const update = useUpdateAgent(agentId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Model</CardTitle>
      </CardHeader>
      <CardContent>
        <AgentBuilderForm<Values>
          schema={schema}
          defaultValues={{ llm_provider: "openai", llm_model: "gpt-4.1-mini" }}
          values={
            agent
              ? { llm_provider: agent.llm_provider, llm_model: agent.llm_model }
              : undefined
          }
          pending={update.isPending}
          onSave={(values) =>
            update.mutate({
              llm_provider: values.llm_provider,
              llm_model: values.llm_model,
            })
          }
        >
          {(form) => (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="llm_provider">Provider</Label>
                <Input id="llm_provider" {...form.register("llm_provider")} />
                <FieldError
                  message={form.formState.errors.llm_provider?.message}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="llm_model">Model</Label>
                <Input id="llm_model" {...form.register("llm_model")} />
                <FieldError
                  message={form.formState.errors.llm_model?.message}
                />
              </div>
            </>
          )}
        </AgentBuilderForm>
      </CardContent>
    </Card>
  );
}
