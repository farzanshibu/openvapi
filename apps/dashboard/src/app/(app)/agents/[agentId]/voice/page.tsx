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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openvapi/ui";

import { useAgent, useUpdateAgent } from "@/hooks/use-agents";
import { AgentBuilderForm, FieldError } from "@/components/agent-builder-form";
import { TestCallWidget } from "@/components/test-call-widget";

const schema = z.object({
  stt_provider: z.string().min(1, "Transcription provider is required"),
  tts_provider: z.string().min(1, "Synthesis provider is required"),
  voice_id: z.string(),
});
type Values = z.infer<typeof schema>;

// deepgram does both STT (Nova) and TTS (Aura); openai/elevenlabs/cartesia are single-mode.
const STT_PROVIDERS = ["deepgram", "openai"];
const TTS_PROVIDERS = ["elevenlabs", "cartesia", "deepgram"];

export default function VoicePage() {
  const { agentId } = useParams<{ agentId: string }>();
  const { data: agent } = useAgent(agentId);
  const update = useUpdateAgent(agentId);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Voice</CardTitle>
        </CardHeader>
        <CardContent>
          <AgentBuilderForm<Values>
            schema={schema}
            defaultValues={{
              stt_provider: "deepgram",
              tts_provider: "elevenlabs",
              voice_id: "",
            }}
            values={
              agent
                ? {
                    stt_provider: agent.stt_provider,
                    tts_provider: agent.tts_provider,
                    voice_id: agent.voice_id ?? "",
                  }
                : undefined
            }
            pending={update.isPending}
            onSave={(values) =>
              update.mutate({
                stt_provider: values.stt_provider,
                tts_provider: values.tts_provider,
                voice_id: values.voice_id || null,
              })
            }
          >
            {(form) => (
              <>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="stt_provider">Transcription (STT)</Label>
                  <Select
                    value={form.watch("stt_provider")}
                    onValueChange={(v) =>
                      form.setValue("stt_provider", v, { shouldDirty: true })
                    }
                  >
                    <SelectTrigger id="stt_provider">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STT_PROVIDERS.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError
                    message={form.formState.errors.stt_provider?.message}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="tts_provider">Synthesis (TTS)</Label>
                  <Select
                    value={form.watch("tts_provider")}
                    onValueChange={(v) =>
                      form.setValue("tts_provider", v, { shouldDirty: true })
                    }
                  >
                    <SelectTrigger id="tts_provider">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TTS_PROVIDERS.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError
                    message={form.formState.errors.tts_provider?.message}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="voice_id">Voice ID</Label>
                  <Input id="voice_id" {...form.register("voice_id")} />
                </div>
              </>
            )}
          </AgentBuilderForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Test call</CardTitle>
        </CardHeader>
        <CardContent>
          <TestCallWidget agentId={agentId} />
        </CardContent>
      </Card>
    </div>
  );
}
