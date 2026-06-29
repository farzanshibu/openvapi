"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useParams } from "next/navigation";
import { cn } from "@openvapi/ui";

const TABS = [
  "identity",
  "model",
  "voice",
  "behavior",
  "knowledge",
  "tools",
] as const;

export default function AgentLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { agentId } = useParams<{ agentId: string }>();
  const base = `/agents/${agentId}`;

  return (
    <div className="flex flex-col gap-6">
      <nav className="flex gap-1 border-b">
        {TABS.map((tab) => {
          const href = `${base}/${tab}`;
          const active = pathname === href;
          return (
            <Link
              key={tab}
              href={href}
              className={cn(
                "border-b-2 px-4 py-2 text-sm font-medium capitalize transition-colors",
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab}
            </Link>
          );
        })}
      </nav>
      <div>{children}</div>
    </div>
  );
}
