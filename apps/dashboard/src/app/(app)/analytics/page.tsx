"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@openvapi/ui";
import type { AnalyticsResponse } from "@openvapi/sdk";

import { useAnalyticsSummary } from "@/hooks/use-analytics";

// PRD §10 — metric cards derived from GET /analytics.
const METRICS: {
  label: string;
  value: (a: AnalyticsResponse) => string;
}[] = [
  { label: "Total calls", value: (a) => String(a.total_calls) },
  {
    label: "Total minutes",
    value: (a) => String(Math.round(a.total_duration_seconds / 60)),
  },
  {
    label: "Avg duration",
    value: (a) => `${Math.round(a.average_duration_seconds)}s`,
  },
];

export default function AnalyticsPage() {
  const { data, isLoading } = useAnalyticsSummary();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Analytics</h1>
      {data ? (
        <p className="text-sm text-muted-foreground">
          {new Date(data.period_start).toLocaleDateString()} –{" "}
          {new Date(data.period_end).toLocaleDateString()}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {METRICS.map((metric) => (
          <Card key={metric.label}>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">
                {metric.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">
              {isLoading || !data ? "—" : metric.value(data)}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
