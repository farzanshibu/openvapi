"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bot,
  BookOpen,
  MessagesSquare,
  Video,
  Wrench,
} from "lucide-react";
import { SidebarNav, type SidebarNavItem } from "@openvapi/ui";

const NAV_ITEMS: SidebarNavItem[] = [
  { href: "/agents", label: "Agents", icon: Bot },
  { href: "/meet", label: "Meet", icon: Video },
  { href: "/knowledge", label: "Knowledge", icon: BookOpen },
  { href: "/tools", label: "Tools", icon: Wrench },
  { href: "/conversations", label: "Conversations", icon: MessagesSquare },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen">
      <aside className="w-60 shrink-0 border-r p-4">
        <div className="mb-6 px-3 text-lg font-semibold">openvapi</div>
        <SidebarNav
          items={NAV_ITEMS}
          activeHref={pathname}
          renderLink={(item, className, content) => (
            <Link href={item.href} className={className}>
              {content}
            </Link>
          )}
        />
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
