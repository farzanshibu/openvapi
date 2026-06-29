"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  TrackToggle,
  useDataChannel,
  useLocalParticipant,
  useTracks,
  useVoiceAssistant,
  VideoTrack,
} from "@livekit/components-react";
import "@livekit/components-styles";
import { Track } from "livekit-client";
import { Badge, Button } from "@openvapi/ui";

import { AgentAudioVisualizerAura } from "@/components/agents-ui/agent-audio-visualizer-aura";
import { useTestCallToken } from "@/hooks/use-calls";

interface Props {
  agentId: string;
  backgroundSound?: string;
  onLeave: () => void;
}

// livekit-client logs these via console.error during normal room teardown (the agent
// deletes the room, so the peer connection / data channels close out from under the
// client). They're benign and non-actionable, but Next's dev overlay surfaces every
// console.error. Suppress only these exact teardown messages while a meet is mounted.
const SUPPRESSED_LK_NOISE = [
  "Unknown DataChannel error",
  "could not createOffer with closed peer connection",
];

function useSuppressLivekitTeardownNoise() {
  useEffect(() => {
    const original = console.error;
    console.error = (...args: unknown[]) => {
      const first = args[0];
      if (
        typeof first === "string" &&
        SUPPRESSED_LK_NOISE.some((m) => first.includes(m))
      ) {
        return;
      }
      original(...args);
    };
    return () => {
      console.error = original;
    };
  }, []);
}

// Fullscreen meet-style call console. Left: agent visualizer + shared screen / camera
// tiles. Right: a single combined, timestamped timeline interleaving user turns, agent
// turns, and tool calls — tool entries expand on click to show arguments + result.
export function MeetConsole({ agentId, backgroundSound = "off", onLeave }: Props) {
  useSuppressLivekitTeardownNoise();
  const mint = useTestCallToken();
  const [conn, setConn] = useState<{ token: string; url: string } | null>(null);
  const started = useRef(false);

  // Auto-connect once on mount (agent + sound were chosen on the new-session page).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mint
      .mutateAsync({ agentId, backgroundSound })
      .then((res) =>
        setConn({
          token: res.token,
          url: res.url || process.env.NEXT_PUBLIC_LIVEKIT_URL || "",
        }),
      )
      .catch(() => onLeave());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!conn) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Connecting…</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-background">
      <LiveKitRoom
        audio
        token={conn.token}
        serverUrl={conn.url}
        connect
        onDisconnected={onLeave}
        className="grid h-full grid-cols-1 lg:grid-cols-[1fr_24rem]"
      >
        <div className="flex min-h-0 flex-col gap-4 p-4">
          <Stage />
          <ControlBar onEnd={onLeave} />
        </div>
        <Timeline />
        <RoomAudioRenderer />
      </LiveKitRoom>
    </div>
  );
}

function Stage() {
  const { state, audioTrack } = useVoiceAssistant();
  const screen = useTracks([Track.Source.ScreenShare])[0];
  const camera = useTracks([Track.Source.Camera]).find((t) => t.participant.isLocal);

  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border bg-muted/30">
      {screen ? (
        <>
          <VideoTrack trackRef={screen} className="h-full w-full object-contain" />
          <span className="absolute left-3 top-3 rounded bg-black/60 px-2 py-1 text-xs text-white">
            Your screen — agent can see this
          </span>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <AgentAudioVisualizerAura
            size="xl"
            state={state}
            audioTrack={audioTrack}
            color="#1FD5F9"
            colorShift={0.3}
            className="aspect-square size-auto w-full max-w-md"
          />
          <span className="text-xs uppercase tracking-wide text-muted-foreground">
            {stateLabel(state)}
          </span>
        </div>
      )}

      {/* Self-view: camera (or agent orb overlay when screen is the main tile). */}
      {camera ? (
        <div className="absolute bottom-3 right-3 h-28 w-44 overflow-hidden rounded-lg border bg-black">
          <VideoTrack trackRef={camera} className="h-full w-full object-cover" />
        </div>
      ) : screen ? (
        <div className="absolute bottom-3 right-3 flex w-44 flex-col items-center gap-1 rounded-lg border bg-background/90 p-2">
          <AgentAudioVisualizerAura
            size="md"
            state={state}
            audioTrack={audioTrack}
            color="#1FD5F9"
            colorShift={0.3}
          />
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
            {stateLabel(state)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

// Humanize the LiveKit agent state for the status label under the visualizer.
function stateLabel(state: string): string {
  switch (state) {
    case "disconnected":
    case "connecting":
    case "initializing":
      return "Connecting…";
    case "listening":
      return "Listening";
    case "thinking":
      return "Thinking…";
    case "speaking":
      return "Speaking";
    default:
      return state;
  }
}

function ControlBar({ onEnd }: { onEnd: () => void }) {
  const { localParticipant } = useLocalParticipant();
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggleScreen = useCallback(async () => {
    setBusy(true);
    try {
      const next = !sharing;
      await localParticipant.setScreenShareEnabled(next);
      setSharing(next);
    } finally {
      setBusy(false);
    }
  }, [localParticipant, sharing]);

  return (
    <div className="flex items-center justify-center gap-2 rounded-xl border p-3">
      <TrackToggle
        source={Track.Source.Microphone}
        className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-accent"
      >
        Mic
      </TrackToggle>
      <TrackToggle
        source={Track.Source.Camera}
        className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-accent"
      >
        Camera
      </TrackToggle>
      <Button
        type="button"
        variant={sharing ? "default" : "outline"}
        size="sm"
        onClick={toggleScreen}
        disabled={busy}
      >
        {sharing ? "Stop sharing" : "Share screen"}
      </Button>
      <Button type="button" variant="destructive" size="sm" onClick={onEnd}>
        End
      </Button>
    </div>
  );
}

// One event in the combined timeline: a spoken turn or a tool call.
type TimelineEvent =
  | { kind: "turn"; id: number; time: string; role: string; text: string }
  | {
      kind: "tool";
      id: number;
      time: string;
      call_id: string;
      name: string;
      arguments: string;
      output?: string;
      is_error?: boolean;
    };

function nowLabel(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function Timeline() {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // Spoken turns (user + agent) interleave into the same feed as tool calls.
  const onTranscript = useCallback((msg: { payload: Uint8Array }) => {
    try {
      const { role, text } = JSON.parse(new TextDecoder().decode(msg.payload));
      if (!text) return;
      setEvents((prev) => [
        ...prev,
        { kind: "turn", id: prev.length, time: nowLabel(), role, text },
      ]);
    } catch {
      /* ignore */
    }
  }, []);
  useDataChannel("transcript", onTranscript);

  // Tool calls: append on invocation; when the result arrives, fill it in on the same
  // entry (and stamp the result time).
  const onTool = useCallback((msg: { payload: Uint8Array }) => {
    let data: {
      calls?: { call_id: string; name: string; arguments: string }[];
      outputs?: { call_id: string; name: string; output: string; is_error: boolean }[];
    };
    try {
      data = JSON.parse(new TextDecoder().decode(msg.payload));
    } catch {
      return;
    }
    setEvents((prev) => {
      let next = [...prev];
      for (const c of data.calls ?? []) {
        if (!next.some((e) => e.kind === "tool" && e.call_id === c.call_id)) {
          next.push({
            kind: "tool",
            id: next.length,
            time: nowLabel(),
            call_id: c.call_id,
            name: c.name,
            arguments: c.arguments,
          });
        }
      }
      for (const o of data.outputs ?? []) {
        next = next.map((e) =>
          e.kind === "tool" && e.call_id === o.call_id
            ? { ...e, output: o.output, is_error: o.is_error, time: nowLabel() }
            : e,
        );
      }
      return next;
    });
  }, []);
  useDataChannel("tool_call", onTool);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 border-l p-3">
      <div className="text-sm font-medium">Live session</div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        {events.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Conversation and tool activity appear here in real time.
          </p>
        ) : (
          events.map((e) =>
            e.kind === "turn" ? (
              <div key={e.id} className="flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {e.role === "user" ? "You" : "Agent"} · {e.time}
                </span>
                <div
                  className={
                    e.role === "user"
                      ? "self-start rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground"
                      : "self-start rounded-lg bg-muted px-3 py-1.5 text-sm"
                  }
                >
                  {e.text}
                </div>
              </div>
            ) : (
              <div key={e.id} className="flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Tool · {e.time}
                </span>
                <button
                  type="button"
                  onClick={() => toggle(e.call_id)}
                  className="flex items-center justify-between gap-2 rounded-md border bg-accent/40 px-3 py-1.5 text-left text-sm hover:bg-accent"
                >
                  <span className="font-mono text-xs">🔧 {e.name}</span>
                  {e.output === undefined ? (
                    <Badge variant="secondary">running…</Badge>
                  ) : e.is_error ? (
                    <Badge variant="destructive">error</Badge>
                  ) : (
                    <Badge variant="outline">done</Badge>
                  )}
                </button>
                {expanded.has(e.call_id) ? (
                  <div className="rounded-md border bg-background p-2 text-xs">
                    <div className="mb-1 font-medium text-muted-foreground">
                      Arguments
                    </div>
                    <pre className="overflow-x-auto whitespace-pre-wrap wrap-break-word">
                      {e.arguments || "—"}
                    </pre>
                    <div className="mb-1 mt-2 font-medium text-muted-foreground">
                      Result
                    </div>
                    <pre className="overflow-x-auto whitespace-pre-wrap wrap-break-word">
                      {e.output ?? "(waiting…)"}
                    </pre>
                  </div>
                ) : null}
              </div>
            ),
          )
        )}
      </div>
    </div>
  );
}
