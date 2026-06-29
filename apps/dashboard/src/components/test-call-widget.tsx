"use client";

import { useCallback, useState } from "react";
import {
  BarVisualizer,
  LiveKitRoom,
  RoomAudioRenderer,
  useDataChannel,
  useMediaDeviceSelect,
  useTrackTranscription,
  useVoiceAssistant,
} from "@livekit/components-react";
import "@livekit/components-styles";
import {
  Badge,
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openvapi/ui";

import { useTestCallToken } from "@/hooks/use-calls";

interface Connection {
  token: string;
  url: string;
}

// Ambient presets mirror the worker's _AMBIENT_CLIPS plus an explicit "off".
const BACKGROUND_SOUNDS = [
  { value: "off", label: "No background" },
  { value: "office", label: "Office ambience" },
  { value: "cafe", label: "Café / crowd" },
  { value: "city", label: "City street" },
];

// In-browser test console: connects to the LiveKit room minted by POST /calls/start,
// shows the assistant audio visualizer, a mic picker, a live transcript, and a live
// tool-call panel fed by the worker's "tool_call" room-data messages. A pre-call
// background-sound picker injects ambient audio into the call.
export function TestCallWidget({ agentId }: { agentId: string }) {
  const mint = useTestCallToken();
  const [conn, setConn] = useState<Connection | null>(null);
  const [backgroundSound, setBackgroundSound] = useState("off");

  const start = async () => {
    const res = await mint.mutateAsync({ agentId, backgroundSound });
    setConn({
      token: res.token,
      url: res.url || process.env.NEXT_PUBLIC_LIVEKIT_URL || "",
    });
  };

  if (!conn) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border p-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="bg-sound">Background sound</Label>
          <Select value={backgroundSound} onValueChange={setBackgroundSound}>
            <SelectTrigger id="bg-sound">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BACKGROUND_SOUNDS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={start} disabled={mint.isPending}>
          {mint.isPending ? "Connecting…" : "Start test call"}
        </Button>
      </div>
    );
  }

  return (
    <LiveKitRoom
      audio
      token={conn.token}
      serverUrl={conn.url}
      connect
      onDisconnected={() => setConn(null)}
      className="flex flex-col gap-4 rounded-lg border p-4"
    >
      <AssistantVisualizer />
      <MicPicker />
      <TranscriptPanel />
      <ToolCallPanel />
      <RoomAudioRenderer />
      <Button variant="outline" onClick={() => setConn(null)}>
        End call
      </Button>
    </LiveKitRoom>
  );
}

function AssistantVisualizer() {
  const { state, audioTrack } = useVoiceAssistant();
  return (
    <div className="flex flex-col items-center gap-2">
      <BarVisualizer
        state={state}
        trackRef={audioTrack}
        barCount={7}
        className="h-24 w-full"
      />
      <span className="text-xs text-muted-foreground">{state}</span>
    </div>
  );
}

function MicPicker() {
  const { devices, activeDeviceId, setActiveMediaDevice } =
    useMediaDeviceSelect({ kind: "audioinput" });

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="mic">Microphone</Label>
      <Select
        value={activeDeviceId || undefined}
        onValueChange={(id) => setActiveMediaDevice(id)}
      >
        <SelectTrigger id="mic">
          <SelectValue placeholder="Default microphone" />
        </SelectTrigger>
        <SelectContent>
          {devices.map((d) => (
            <SelectItem key={d.deviceId} value={d.deviceId}>
              {d.label || `Microphone ${d.deviceId.slice(0, 6)}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function TranscriptPanel() {
  // Transcription segments carried on the assistant's audio track. LiveKit
  // attaches both the user's and the agent's segments to this track.
  const { audioTrack } = useVoiceAssistant();
  const { segments } = useTrackTranscription(audioTrack);

  return (
    <div className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-md border p-3">
      {segments.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Transcript will appear here once the conversation starts.
        </p>
      ) : (
        segments.map((s) => (
          <p key={s.id} className="text-sm">
            {s.text}
          </p>
        ))
      )}
    </div>
  );
}

interface ToolCall {
  call_id: string;
  name: string;
  arguments: string;
  output?: string;
  is_error?: boolean;
}

// Worker payload published on the "tool_call" topic: a batch of calls + their outputs.
interface ToolCallMessage {
  calls: { call_id: string; name: string; arguments: string }[];
  outputs: { call_id: string; name: string; output: string; is_error: boolean }[];
}

function ToolCallPanel() {
  const [calls, setCalls] = useState<ToolCall[]>([]);

  // Each message carries the calls invoked this turn and (separately) their outputs.
  // Merge by call_id so a card shows arguments and result together as the result lands.
  const onMessage = useCallback((msg: { payload: Uint8Array }) => {
    let data: ToolCallMessage;
    try {
      data = JSON.parse(new TextDecoder().decode(msg.payload));
    } catch {
      return;
    }
    setCalls((prev) => {
      const byId = new Map(prev.map((c) => [c.call_id, { ...c }]));
      for (const c of data.calls ?? []) {
        byId.set(c.call_id, { ...byId.get(c.call_id), ...c });
      }
      for (const o of data.outputs ?? []) {
        const existing = byId.get(o.call_id) ?? {
          call_id: o.call_id,
          name: o.name,
          arguments: "",
        };
        byId.set(o.call_id, {
          ...existing,
          output: o.output,
          is_error: o.is_error,
        });
      }
      return Array.from(byId.values());
    });
  }, []);

  useDataChannel("tool_call", onMessage);

  return (
    <div className="flex flex-col gap-2">
      <Label>Tool calls</Label>
      <div className="flex max-h-60 flex-col gap-2 overflow-y-auto rounded-md border p-3">
        {calls.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Tool calls made by the agent appear here.
          </p>
        ) : (
          calls.map((c) => (
            <div key={c.call_id} className="rounded-md border p-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{c.name}</span>
                {c.output === undefined ? (
                  <Badge variant="secondary">running…</Badge>
                ) : c.is_error ? (
                  <Badge variant="destructive">error</Badge>
                ) : (
                  <Badge variant="outline">done</Badge>
                )}
              </div>
              {c.arguments ? (
                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap wrap-break-word text-xs text-muted-foreground">
                  {c.arguments}
                </pre>
              ) : null}
              {c.output !== undefined ? (
                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap wrap-break-word text-xs">
                  {c.output}
                </pre>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
