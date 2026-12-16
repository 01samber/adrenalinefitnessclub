"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppleWatchProcedure } from "@/components/progress/AppleWatchProcedure";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { Input } from "@/components/ui/Input";
import { ApiClientError, apiGet, apiPost } from "@/lib/api-client";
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
  visceralFatKg: string | null;
  basalMetabolicRate: number | null;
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

function readingLine(item: MeasurementRow) {
  const parts = [`${item.weightKg} kg`];
  if (item.bmi) parts.push(`BMI ${item.bmi}`);
  if (item.bodyFatPercentage) parts.push(`fat ${item.bodyFatPercentage}%`);
  if (item.musclePercentage) parts.push(`muscle ${item.musclePercentage}%`);
  if (item.waterPercentage) parts.push(`water ${item.waterPercentage}%`);
  if (item.visceralFatKg) parts.push(`visceral ${item.visceralFatKg}`);
  if (item.basalMetabolicRate) parts.push(`BMR ${item.basalMetabolicRate}`);
  return parts.join(" · ");
}

function ClientProgressContent() {
  const [data, setData] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [weightKg, setWeightKg] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [muscle, setMuscle] = useState("");
  const [water, setWater] = useState("");
  const [visceral, setVisceral] = useState("");
  const [bmr, setBmr] = useState("");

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

  async function saveReading(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiPost("/api/client/progress", {
        weightKg: Number(weightKg),
        ...(bodyFat ? { bodyFatPercentage: Number(bodyFat) } : {}),
        ...(muscle ? { musclePercentage: Number(muscle) } : {}),
        ...(water ? { waterPercentage: Number(water) } : {}),
        ...(visceral ? { visceralFatKg: Number(visceral) } : {}),
        ...(bmr ? { basalMetabolicRate: Number(bmr) } : {}),
      });
      setWeightKg("");
      setBodyFat("");
      setMuscle("");
      setWater("");
      setVisceral("");
      setBmr("");
      setNotice("OKOK reading saved. Anwar can see it on your progress.");
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save the OKOK reading.");
    } finally {
      setSaving(false);
    }
  }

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
            headline="Copy the reading from OKOK International after you weigh in."
            detail="OKOK does not send a feed to the club. The numbers you save here are the ones Anwar sees."
          />
          <AppleWatchProcedure procedure={data?.appleWatchProcedure ?? null} />
          {error ? <p className="text-sm text-afc-red">{error}</p> : null}
          {notice ? <p className="text-sm text-afc-green">{notice}</p> : null}
          {data?.membership ? (
            <Card title="Your membership" subtitle={data.membership.planName}>
              <p className="text-sm text-afc-light-grey">
                List price {formatClientCurrency(data.membership.listPrice, data.membership.currency)}
              </p>
              {data.membership.discount ? (
                <p className="mt-2 text-sm text-afc-gold">
                  Your discount {data.membership.discount.type === "PERCENT" ? `${Number(data.membership.discount.value)}%` : formatClientCurrency(data.membership.discount.amount, data.membership.currency)}.
                </p>
              ) : (
                <p className="mt-2 text-sm text-afc-soft-grey">A private discount, if Anwar gives you one, appears only here.</p>
              )}
              {data.membership.ptPrice ? (
                <p className="mt-2 text-sm text-afc-gold">
                  {data.membership.ptName ?? "PT integrated session"} {formatClientCurrency(data.membership.ptPrice, data.membership.currency)}
                </p>
              ) : null}
              <p className="mt-2 text-sm text-afc-white">
                You pay {formatClientCurrency(data.membership.price, data.membership.currency)}.
              </p>
            </Card>
          ) : null}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Save an OKOK reading" subtitle="Weight is required. Copy the rest from the OKOK screen.">
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={saveReading}>
                <Input label="Weight (kg)" type="number" step="0.1" min="1" value={weightKg} onChange={(event) => setWeightKg(event.target.value)} required />
                <Input label="Body fat %" type="number" step="0.1" value={bodyFat} onChange={(event) => setBodyFat(event.target.value)} />
                <Input label="Muscle %" type="number" step="0.1" value={muscle} onChange={(event) => setMuscle(event.target.value)} />
                <Input label="Water %" type="number" step="0.1" value={water} onChange={(event) => setWater(event.target.value)} />
                <Input label="Visceral fat" type="number" step="0.1" value={visceral} onChange={(event) => setVisceral(event.target.value)} />
                <Input label="BMR" type="number" step="1" value={bmr} onChange={(event) => setBmr(event.target.value)} />
                <div className="sm:col-span-2">
                  <Button type="submit" loading={saving || loading}>Save OKOK reading</Button>
                </div>
              </form>
            </Card>
            <Card title="Saved readings" subtitle="Newest first">
              {loading ? <p className="text-sm text-afc-soft-grey">Loading…</p> : data?.measurements.length ? (
                <ul className="space-y-3 text-sm">
                  {data.measurements.map((item) => (
                    <li key={item.id} className="border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                      <p className="text-afc-white">{formatWhen(item.measuredAt)}</p>
                      <p className="text-afc-light-grey">{readingLine(item)}</p>
                      {item.coachAssessment ? <p className="text-afc-soft-grey">{item.coachAssessment}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-afc-soft-grey">No readings yet.</p>}
            </Card>
          </div>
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
