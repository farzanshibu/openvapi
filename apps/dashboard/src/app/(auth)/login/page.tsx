"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@openvapi/auth";
import { ApiError } from "@openvapi/sdk";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@openvapi/ui";

type Mode = "login" | "register";

export default function LoginPage() {
  const { login, register } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setPending(true);
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    try {
      if (mode === "register") {
        const org = String(data.get("organization_name") ?? "");
        await register(email, password, org);
      } else {
        await login(email, password);
      }
      router.push("/agents");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setPending(false);
    }
  };

  const isRegister = mode === "register";

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{isRegister ? "Create account" : "Sign in"}</CardTitle>
        <CardDescription>
          {isRegister
            ? "Set up a new openvapi workspace."
            : "Access your openvapi workspace."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          {isRegister ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="organization_name">Organization</Label>
              <Input
                id="organization_name"
                name="organization_name"
                type="text"
                required
              />
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" required />
          </div>

          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}

          <Button type="submit" disabled={pending}>
            {pending
              ? "Please wait…"
              : isRegister
                ? "Create account"
                : "Sign in"}
          </Button>

          <button
            type="button"
            className="text-sm text-muted-foreground underline"
            onClick={() => {
              setError(null);
              setMode(isRegister ? "login" : "register");
            }}
          >
            {isRegister
              ? "Already have an account? Sign in"
              : "Need an account? Register"}
          </button>
        </form>
      </CardContent>
    </Card>
  );
}
