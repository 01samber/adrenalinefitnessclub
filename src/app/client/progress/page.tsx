"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppleWatchProcedure } from "@/components/progress/AppleWatchProcedure";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { apiGet } from "@/lib/api-client";
import { clientSidebarItems } from "@/lib/client-sidebar";
import { formatClientCurrency } from "@/lib/client-utils";
import type { MembershipQuote } from "@/types/api";

interface MeasurementRow {
  id: string;
  measuredAt: string;
  weightKg: string;
  bmi: string | null;
  bodyFatPercentage: string | null;
  musclePercentage: string | null;
  waterPercentage: string | null;
  boneMassKg: string | null;
  visceralFatKg: string | null;
  proteinPercentage: string | null;
  subcutaneousFatPercentage: string | null;
  skeletalMusclePercentage: string | null;
  basalMetabolicRate: number | null;
  metabolicAge: number | null;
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

function readingParts(item: MeasurementRow) {
  const parts = [`Weight ${item.weightKg} kg`];
  if (item.bmi) parts.push(`BMI ${item.bmi}`);
  if (item.bodyFatPercentage) parts.push(`Body fat ${item.bodyFatPercentage}%`);
  if (item.musclePercentage) parts.push(`Muscle ${item.musclePercentage}%`);
  if (item.skeletalMusclePercentage) parts.push(`Skeletal muscle ${item.skeletalMusclePercentage}%`);
  if (item.waterPercentage) parts.push(`Water ${item.waterPercentage}%`);
  if (item.boneMassKg) parts.push(`Bone ${item.boneMassKg} kg`);
  if (item.visceralFatKg) parts.push(`Visceral fat ${item.visceralFatKg}`);
  if (item.proteinPercentage) parts.push(`Protein ${item.proteinPercentage}%`);
  if (item.subcutaneousFatPercentage) parts.push(`Subcutaneous fat ${item.subcutaneousFatPercentage}%`);
  if (item.basalMetabolicRate) parts.push(`BMR ${item.basalMetabolicRate}`);
  if (item.metabolicAge) parts.push(`Body age ${item.metabolicAge}`);
  return parts.join(" · ");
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
            headline="Your OKOK readings, saved by Anwar."
            detail="You can view every figure from the scale. Only Anwar imports the OKOK screenshot."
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
              <ul className="space-y-3 text-sm">
                {data.measurements.map((item) => (
                  <li key={item.id} className="border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                    <p className="text-afc-white">{formatWhen(item.measuredAt)}</p>
                    <p className="text-afc-light-grey">{readingParts(item)}</p>
                    {item.coachAssessment ? <p className="text-afc-soft-grey">{item.coachAssessment}</p> : null}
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
