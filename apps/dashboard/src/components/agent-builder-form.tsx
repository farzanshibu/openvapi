"use client";

import type { ReactNode } from "react";
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type UseFormReturn,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ZodType } from "zod";
import { Button } from "@openvapi/ui";

// react-hook-form + zod wrapper shared by the agent-builder tabs. Each tab
// passes a zod schema, default values, and a render function that wires fields
// via the provided form (form.register, form.formState.errors, ...).
export function AgentBuilderForm<TValues extends FieldValues>({
  schema,
  defaultValues,
  values,
  onSave,
  pending,
  children,
}: {
  schema: ZodType<TValues>;
  defaultValues: DefaultValues<TValues>;
  // Server-loaded values to reset the form to once they arrive.
  values?: TValues;
  onSave: (values: TValues) => void;
  pending?: boolean;
  children: (form: UseFormReturn<TValues>) => ReactNode;
}) {
  const form = useForm<TValues>({
    resolver: zodResolver(schema),
    defaultValues,
    values,
  });

  return (
    <form
      onSubmit={form.handleSubmit((data) => onSave(data))}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-4">{children(form)}</div>
      <div>
        <Button type="submit" disabled={pending || form.formState.isSubmitting}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

// Small inline field-error helper for the tabs.
export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-destructive">{message}</p>;
}
