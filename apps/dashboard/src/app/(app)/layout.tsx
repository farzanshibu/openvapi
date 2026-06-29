"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@openvapi/auth";

import { AppShell } from "@/components/app-shell";

// Client-side auth guard. Tokens live in localStorage, which is unavailable
// during SSR / first paint, so we wait until mounted before deciding — this
// avoids redirecting an authenticated user on hydration. Move to Next
// middleware if/when sessions migrate to cookies.
export default function AppLayout({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setChecked(true);
  }, []);

  useEffect(() => {
    if (checked && !isAuthenticated) router.replace("/login");
  }, [checked, isAuthenticated, router]);

  // Render nothing until we've read the client token and confirmed auth.
  if (!checked || !isAuthenticated) return null;

  return <AppShell>{children}</AppShell>;
}
