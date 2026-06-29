"use client";

import { useState } from "react";
import Link from "next/link";
import type { ChunkStrategy } from "@openvapi/sdk";
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openvapi/ui";

import {
  useCreateKnowledgeBase,
  useDeleteKnowledgeBase,
  useKnowledgeBases,
} from "@/hooks/use-knowledge-bases";

const STRATEGIES: ChunkStrategy[] = [
  "fixed",
  "recursive",
  "semantic",
  "parent_child",
];

// Embedding provider → default model. A KB can't change provider after creation
// (vector dimensions differ), so it's chosen here at create time.
const EMBED_PROVIDERS: Record<string, string> = {
  openai: "text-embedding-3-small",
  gemini: "gemini-embedding-2",
  bge: "BAAI/bge-small-en-v1.5",
};

export default function KnowledgePage() {
  const { data: kbs, isLoading } = useKnowledgeBases();
  const create = useCreateKnowledgeBase();
  const remove = useDeleteKnowledgeBase();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [strategy, setStrategy] = useState<ChunkStrategy>("recursive");
  const [provider, setProvider] = useState("openai");

  const submit = async () => {
    if (!name.trim()) return;
    await create.mutateAsync({
      name: name.trim(),
      chunk_strategy: strategy,
      embedding_provider: provider,
      embedding_model: EMBED_PROVIDERS[provider],
    });
    setName("");
    setStrategy("recursive");
    setProvider("openai");
    setOpen(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Knowledge</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>New knowledge base</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New knowledge base</DialogTitle>
              <DialogDescription>
                Documents are chunked, embedded, and stored for retrieval.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4 py-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="kb-name">Name</Label>
                <Input
                  id="kb-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Product docs"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="kb-provider">Embedding provider</Label>
                <Select value={provider} onValueChange={setProvider}>
                  <SelectTrigger id="kb-provider">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(EMBED_PROVIDERS).map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="kb-strategy">Chunk strategy</Label>
                <Select
                  value={strategy}
                  onValueChange={(v) => setStrategy(v as ChunkStrategy)}
                >
                  <SelectTrigger id="kb-strategy">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STRATEGIES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                onClick={submit}
                disabled={create.isPending || !name.trim()}
              >
                {create.isPending ? "Creating…" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (kbs ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No knowledge bases yet. Create your first one.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(kbs ?? []).map((kb) => (
            <Card key={kb.id} className="relative">
              <Link href={`/knowledge/${kb.id}`}>
                <CardHeader>
                  <CardTitle className="pr-20">{kb.name}</CardTitle>
                  <CardDescription>
                    {kb.document_count} document
                    {kb.document_count === 1 ? "" : "s"} · {kb.chunk_strategy}
                  </CardDescription>
                </CardHeader>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                className="absolute right-3 top-3 text-destructive hover:text-destructive"
                disabled={remove.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete "${kb.name}"? This removes its documents and embeddings. This cannot be undone.`,
                    )
                  ) {
                    remove.mutate(kb.id);
                  }
                }}
              >
                Delete
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
