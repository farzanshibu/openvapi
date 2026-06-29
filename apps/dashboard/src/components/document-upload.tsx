"use client";

import { useRef, useState } from "react";
import { Button, Input } from "@openvapi/ui";

import { useAddWebsite, useUploadDocument } from "@/hooks/use-documents";

// Drag-and-drop dropzone with a real upload progress bar. Uploads via the
// presigned flow (request upload URL -> PUT bytes -> trigger ingest) using XHR
// so we can report request-body progress.
export function DocumentUpload({ kbId }: { kbId: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadDocument(kbId);
  const addWebsite = useAddWebsite(kbId);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState("");

  const sendUrl = () => {
    const u = url.trim();
    if (!u) return;
    setError(null);
    addWebsite.mutate(u, {
      onSuccess: () => setUrl(""),
      onError: (err) =>
        setError(err instanceof Error ? err.message : "Failed to add website"),
    });
  };

  const send = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    setProgress(0);
    upload.mutate(
      { file, onProgress: setProgress },
      {
        onSettled: () => setProgress(null),
        onError: (err) =>
          setError(err instanceof Error ? err.message : "Upload failed"),
      },
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          send(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-center ${
          dragging ? "border-primary bg-accent" : "border-input"
        }`}
      >
        <p className="text-sm text-muted-foreground">
          Drop a PDF, DOCX, or text file here, or choose one to upload.
        </p>

        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={(e) => send(e.target.files)}
        />

        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={upload.isPending}
        >
          {upload.isPending ? "Uploading…" : "Choose file"}
        </Button>

        {progress !== null ? (
          <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

      {/* Or ingest a web page by URL. */}
      <div className="flex items-center gap-2">
        <Input
          type="url"
          placeholder="https://example.com/page"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") sendUrl();
          }}
        />
        <Button
          type="button"
          variant="outline"
          onClick={sendUrl}
          disabled={addWebsite.isPending || !url.trim()}
        >
          {addWebsite.isPending ? "Adding…" : "Add website"}
        </Button>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
