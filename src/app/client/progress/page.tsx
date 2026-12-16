"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppleWatchProcedure } from "@/components/progress/AppleWatchProcedure";
import { measurementToOkokValues, OkokDetails } from "@/components/progress/OkokDetails";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { apiGet } from "@/lib/api-client";
import { clientSidebarItems } from "@/lib/client-sidebar";
import { formatClientCurrency } from "@/lib/client-utils";
import type { OkokRatings } from "@/types/okok";
import type { MembershipQuote } from "@/types/api";

interface MeasurementRow {
  id: string;
  measuredAt: string;
  weightKg: string;
  bmi: string | null;
  bodyFatPercentage: string | null;
  bodyFatKg: string | null;
  skeletalMusclePercentage: string | null;
  skeletalMuscleKg: string | null;
  musclePercentage: string | null;
  muscleKg: string | null;
  waterPercentage: string | null;
  waterLiters: string | null;
  visceralFatKg: string | null;
  basalMetabolicRate: number | null;
  okokRatings: OkokRatings | null;
  coachAssessment: string | null;
}

interface ProgressPayload {
  measurements: MeasurementRow[];
  membership: MembershipQuote | null;
  appleWatchProcedure: {
    title: string;
    summary: string;
    steps: { position: number; title: string; instruction: string }[];
  } | null;
}

function formatWhen(value: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function ClientProgressContent() {
  const [data, setData] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setError("");
      try {
        const result = await apiGet<ProgressPayload>("/api/client/progress");
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load progress.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  return (
    <AppShell
      title="Progress"
      subtitle="OKOK readings"
      sidebarItems={clientSidebarItems}
      brandSubtitle="Athlete"
    >
      {error && !data ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand
            kicker="Your record"
            headline="Your OKOK details, saved by Anwar."
            detail="You can view the same list OKOK shows: weight, BMI, fat, muscle, water, V-fat, and basal metabolism. Only Anwar imports the screenshot."
          />
          <AppleWatchProcedure procedure={data?.appleWatchProcedure ?? null} />
          {data?.membership ? (
            <Card title="Your membership" subtitle={data.membership.planName}>
              <p className="text-sm text-afc-white">
                You pay {formatClientCurrency(data.membership.price, data.membership.currency)}.
              </p>
            </Card>
          ) : null}
          <Card title="Saved readings" subtitle={loading ? "Loading…" : "Newest first"}>
            {data?.measurements.length ? (
              <ul className="space-y-6">
                {data.measurements.map((item) => (
                  <li key={item.id}>
                    <p className="mb-2 text-sm text-afc-white">{formatWhen(item.measuredAt)}</p>
                    <OkokDetails values={measurementToOkokValues(item)} ratings={item.okokRatings} />
                    {item.coachAssessment ? <p className="mt-2 text-sm text-afc-soft-grey">{item.coachAssessment}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-afc-soft-grey">{loading ? "Loading…" : "No readings yet."}</p>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function ClientProgressPage() {
  return (
    <AuthGuard requiredRole="CLIENT">
      <ClientProgressContent />
    </AuthGuard>
  );
}
