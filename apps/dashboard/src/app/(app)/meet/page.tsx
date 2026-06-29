"use client";

import { useState } from "react";
import {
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
import { MeetConsole } from "@/components/meet-console";

const BACKGROUND_SOUNDS = [
  { value: "off", label: "No background" },
  { value: "office", label: "Office ambience" },
  { value: "cafe", label: "Café / crowd" },
  { value: "city", label: "City street" },
];

// New meet session: pick which agent to talk to + ambient sound, then launch the
// fullscreen call console.
export default function MeetPage() {
  const { data: agents, isLoading } = useAgents();
  const [agentId, setAgentId] = useState<string>("");
  const [backgroundSound, setBackgroundSound] = useState("off");
  const [session, setSession] = useState<{
    agentId: string;
    backgroundSound: string;
  } | null>(null);

  if (session) {
    return (
      <MeetConsole
        agentId={session.agentId}
        backgroundSound={session.backgroundSound}
        onLeave={() => setSession(null)}
      />
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle>New meeting</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="agent">Agent</Label>
            <Select value={agentId} onValueChange={setAgentId}>
              <SelectTrigger id="agent">
                <SelectValue
                  placeholder={isLoading ? "Loading…" : "Choose an agent"}
                />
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

          <Button
            disabled={!agentId}
            onClick={() => setSession({ agentId, backgroundSound })}
          >
            Start meeting
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
