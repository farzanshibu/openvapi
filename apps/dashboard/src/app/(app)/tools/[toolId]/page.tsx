"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import type { ToolDefinition, ToolType } from "@openvapi/sdk";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@openvapi/ui";

import { useTools, useSaveTools, useValidateTool } from "@/hooks/use-tools";

const TYPE_LABELS: Record<ToolType, string> = {
  http: "HTTP / REST",
  database: "Database",
  webhook: "Webhook",
  python: "Python function",
};
const TYPES: ToolType[] = ["http", "database", "webhook", "python"];

function emptyTool(type: ToolType = "http"): ToolDefinition {
  return { name: "", description: "", type, config: {} };
}

export default function ToolEditorPage() {
  const { toolId } = useParams<{ toolId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const agentId = searchParams.get("agent") ?? "";
  const isNew = toolId === "new";
  const index = isNew ? -1 : Number(toolId);

  const { data: tools } = useTools(agentId);
  const save = useSaveTools(agentId);
  const validate = useValidateTool();

  const [draft, setDraft] = useState<ToolDefinition>(emptyTool());
  const [validationMsg, setValidationMsg] = useState<string | null>(null);

  // Seed the draft from the loaded list once it arrives (for an existing tool).
  useEffect(() => {
    if (isNew) return;
    const existing = tools?.[index];
    if (existing) setDraft(existing);
  }, [isNew, index, tools]);

  const config = (draft.config ?? {}) as Record<string, string>;
  const setConfig = (key: string, value: string) =>
    setDraft((d) => ({ ...d, config: { ...d.config, [key]: value } }));

  const onSave = async () => {
    const list = [...(tools ?? [])];
    if (isNew) list.push(draft);
    else list[index] = draft;
    await save.mutateAsync(list);
    if (agentId) router.push(`/agents/${agentId}/tools`);
    else router.push("/tools");
  };

  const onValidate = async () => {
    setValidationMsg(null);
    try {
      await validate.mutateAsync(draft);
      setValidationMsg("Valid ✓");
    } catch (err) {
      setValidationMsg(err instanceof Error ? err.message : "Validation failed");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">
        {isNew ? "New tool" : draft.name || "Tool"}
      </h1>

      <Card>
        <CardHeader>
          <CardTitle>{TYPE_LABELS[draft.type]} configuration</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={draft.name}
              onChange={(e) =>
                setDraft((d) => ({ ...d, name: e.target.value }))
              }
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              value={draft.description}
              onChange={(e) =>
                setDraft((d) => ({ ...d, description: e.target.value }))
              }
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="type">Type</Label>
            <Select
              value={draft.type}
              onValueChange={(v) =>
                setDraft((d) => ({ ...d, type: v as ToolType }))
              }
            >
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {draft.type === "http" ? (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="method">Method</Label>
                <Input
                  id="method"
                  placeholder="POST"
                  value={config.method ?? ""}
                  onChange={(e) => setConfig("method", e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="url">URL</Label>
                <Input
                  id="url"
                  value={config.url ?? ""}
                  onChange={(e) => setConfig("url", e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="headers">Headers (JSON)</Label>
                <Textarea
                  id="headers"
                  rows={3}
                  value={config.headers ?? ""}
                  onChange={(e) => setConfig("headers", e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="body">Body template</Label>
                <Textarea
                  id="body"
                  rows={4}
                  value={config.body ?? ""}
                  onChange={(e) => setConfig("body", e.target.value)}
                />
              </div>
            </>
          ) : null}

          {draft.type === "webhook" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="url">URL</Label>
              <Input
                id="url"
                value={config.url ?? ""}
                onChange={(e) => setConfig("url", e.target.value)}
              />
            </div>
          ) : null}

          {draft.type === "database" ? (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="dsn">Connection (DSN)</Label>
                <Input
                  id="dsn"
                  placeholder="postgresql://…"
                  value={config.dsn ?? ""}
                  onChange={(e) => setConfig("dsn", e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="query">SQL query</Label>
                <Textarea
                  id="query"
                  rows={4}
                  value={config.query ?? ""}
                  onChange={(e) => setConfig("query", e.target.value)}
                />
              </div>
            </>
          ) : null}

          {draft.type === "python" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="code">Python source</Label>
              <Textarea
                id="code"
                rows={10}
                value={config.code ?? ""}
                onChange={(e) => setConfig("code", e.target.value)}
              />
            </div>
          ) : null}

          <div className="flex items-center gap-3">
            <Button onClick={onSave} disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
            <Button
              variant="outline"
              onClick={onValidate}
              disabled={validate.isPending}
            >
              {validate.isPending ? "Validating…" : "Validate"}
            </Button>
            {validationMsg ? (
              <span className="text-sm text-muted-foreground">
                {validationMsg}
              </span>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
