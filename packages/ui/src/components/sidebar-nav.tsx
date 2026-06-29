"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "../lib/utils";

export interface SidebarNavItem {
  href: string;
  label: string;
  icon?: LucideIcon;
}

export interface SidebarNavProps
  extends React.HTMLAttributes<HTMLElement> {
  items: SidebarNavItem[];
  activeHref?: string;
  // Render prop for the link element so the consumer supplies its router's
  // <Link> (keeps this package framework-agnostic — no next/link dependency).
  renderLink: (
    item: SidebarNavItem,
    className: string,
    children: React.ReactNode,
  ) => React.ReactNode;
}

export function SidebarNav({
  items,
  activeHref,
  renderLink,
  className,
  ...props
}: SidebarNavProps) {
  return (
    <nav className={cn("flex flex-col gap-1", className)} {...props}>
      {items.map((item) => {
        const active =
          activeHref === item.href || activeHref?.startsWith(`${item.href}/`);
        const Icon = item.icon;
        const linkClass = cn(
          "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
          active
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        );
        return (
          <React.Fragment key={item.href}>
            {renderLink(
              item,
              linkClass,
              <>
                {Icon ? <Icon className="h-4 w-4" /> : null}
                <span>{item.label}</span>
              </>,
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
