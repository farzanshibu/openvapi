"use client";

import { useParams } from "next/navigation";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@openvapi/ui";

import { useCall } from "@/hooks/use-calls";

export default function ConversationPage() {
  const { callId } = useParams<{ callId: string }>();
  const { data: call, isLoading } = useCall(callId);

  const messages = call?.messages ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">Conversation</h1>
        {call ? <Badge variant="secondary">{call.status}</Badge> : null}
      </div>

      {call?.audio_url ? (
        <Card>
          <CardHeader>
            <CardTitle>Recording</CardTitle>
          </CardHeader>
          <CardContent>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <audio controls src={call.audio_url} className="w-full" />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Transcript</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No transcript available.
            </p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="flex flex-col gap-1">
                <span className="text-xs font-medium uppercase text-muted-foreground">
                  {m.role}
                  {m.created_at
                    ? ` · ${new Date(m.created_at).toLocaleTimeString()}`
                    : ""}
                </span>
                <p className="text-sm">{m.content}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
