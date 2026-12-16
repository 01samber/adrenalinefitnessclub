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
import { ApiClientError, apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import { ownerSidebarItems } from "@/lib/owner-sidebar";
import type { MembershipQuote } from "@/types/api";

interface Athlete {
  id: string;
  fullName: string;
  email: string;
}

interface Measurement {
  id: string;
  measuredAt: string;
  weightKg: string;
  bmi: string | null;
  bodyFatPercentage: string | null;
  coachAssessment: string | null;
}

interface Metric {
  id: string;
  metricType: string;
  value: string;
  unit: string;
  recordedAt: string;
  source: string;
}

interface ProgressPayload {
  athlete: Athlete & { heightCm: string | null };
  measurements: Measurement[];
  wearables: {
    connections: { id: string; label: string; status: string; deviceLabel: string | null }[];
    metrics: Metric[];
  };
  membership: MembershipQuote | null;
  discount: { discountType: "PERCENT" | "FIXED"; value: string; note: string | null } | null;
  appleWatchProcedure: {
    title: string;
    summary: string;
    steps: { position: number; title: string; instruction: string }[];
  } | null;
}

function formatWhen(value: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function OwnerProgressContent() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [clientId, setClientId] = useState("");
  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [weightKg, setWeightKg] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [assessment, setAssessment] = useState("");
  const [steps, setSteps] = useState("");
  const [heartRate, setHeartRate] = useState("");
  const [calories, setCalories] = useState("");
  const [sleepHours, setSleepHours] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = useState("");
  const [discountNote, setDiscountNote] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError("");
      try {
        const roster = await apiGet<{ athletes: Athlete[] }>("/api/owner/progress");
        if (cancelled) return;
        setAthletes(roster.athletes);
        const selected = clientId || roster.athletes[0]?.id || "";
        if (!clientId && selected) setClientId(selected);
        if (selected) {
          const detail = await apiGet<ProgressPayload>(`/api/owner/progress?clientId=${selected}`);
          if (!cancelled) {
            setProgress(detail);
            setDiscountType(detail.discount?.discountType ?? "PERCENT");
            setDiscountValue(detail.discount?.value ?? "");
            setDiscountNote(detail.discount?.note ?? "");
          }
        }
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
  }, [clientId, reloadKey]);

  async function saveProgress(event: React.FormEvent) {
    event.preventDefault();
    if (!clientId) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiPost("/api/owner/progress", {
        clientId,
        ...(weightKg ? { weightKg: Number(weightKg) } : {}),
        ...(bodyFat ? { bodyFatPercentage: Number(bodyFat) } : {}),
        ...(assessment.trim() ? { coachAssessment: assessment.trim() } : {}),
        ...(steps ? { steps: Number(steps) } : {}),
        ...(heartRate ? { heartRateBpm: Number(heartRate) } : {}),
        ...(calories ? { calories: Number(calories) } : {}),
        ...(sleepHours ? { sleepHours: Number(sleepHours) } : {}),
      });
      setWeightKg("");
      setBodyFat("");
      setAssessment("");
      setSteps("");
      setHeartRate("");
      setCalories("");
      setSleepHours("");
      setNotice("Progress saved. This athlete can see it on their Progress page.");
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save progress.");
    } finally {
      setSaving(false);
    }
  }

  async function saveDiscount(event: React.FormEvent) {
    event.preventDefault();
    if (!clientId) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiPut(`/api/owner/clients/${clientId}/discount`, {
        discountType,
        value: Number(discountValue),
        ...(discountNote.trim() ? { note: discountNote.trim() } : {}),
      });
      setNotice("Discount saved for this athlete only. It does not change the list price other members see.");
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save the discount.");
    } finally {
      setSaving(false);
    }
  }

  async function clearDiscount() {
    if (!clientId) return;
    setSaving(true);
    setError("");
    try {
      await apiDelete(`/api/owner/clients/${clientId}/discount`);
      setDiscountValue("");
      setDiscountNote("");
      setNotice("Discount removed from this athlete.");
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not remove the discount.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Progress"
      subtitle="Manual records and watch totals"
      sidebarItems={ownerSidebarItems}
      brandSubtitle="Coach Mode"
    >
      {error && !athletes.length && !loading ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand
            kicker="Athletes"
            headline="Enter progress for anyone without a watch. Watch totals land on the same record."
            detail="An athlete connects an Apple Watch or Samsung Watch once on their phone. After that, the daily totals arrive here on their own. You can still enter a record by hand."
          />
          <AppleWatchProcedure procedure={progress?.appleWatchProcedure ?? null} />
          <label className="flex max-w-md flex-col gap-2 text-sm font-medium text-afc-light-grey">
            Athlete
            <select
              className="min-h-[48px] rounded-lg border border-afc-border-grey bg-afc-black/50 px-4 text-afc-white"
              value={clientId}
              onChange={(event) => {
                setLoading(true);
                setClientId(event.target.value);
              }}
            >
              {athletes.map((athlete) => (
                <option key={athlete.id} value={athlete.id}>
                  {athlete.fullName}
                </option>
              ))}
            </select>
          </label>
          {error ? <p className="text-sm text-afc-red">{error}</p> : null}
          {notice ? <p className="text-sm text-afc-green">{notice}</p> : null}
          {progress ? (
            <div className="grid gap-5 lg:grid-cols-2">
              <Card title="Manual progress" subtitle={progress.athlete.fullName}>
                <form className="grid gap-3 sm:grid-cols-2" onSubmit={saveProgress}>
                  <Input label="Weight (kg)" type="number" step="0.1" value={weightKg} onChange={(event) => setWeightKg(event.target.value)} />
                  <Input label="Body fat %" type="number" step="0.1" value={bodyFat} onChange={(event) => setBodyFat(event.target.value)} />
                  <Input label="Steps" type="number" value={steps} onChange={(event) => setSteps(event.target.value)} />
                  <Input label="Heart rate" type="number" value={heartRate} onChange={(event) => setHeartRate(event.target.value)} />
                  <Input label="Calories" type="number" value={calories} onChange={(event) => setCalories(event.target.value)} />
                  <Input label="Sleep hours" type="number" step="0.1" value={sleepHours} onChange={(event) => setSleepHours(event.target.value)} />
                  <div className="sm:col-span-2">
                    <Input label="Coach note" value={assessment} onChange={(event) => setAssessment(event.target.value)} />
                  </div>
                  <div className="sm:col-span-2">
                    <Button type="submit" loading={saving}>Save progress</Button>
                  </div>
                </form>
              </Card>
              <Card title="Private discount" subtitle="Shown only on this athlete’s membership">
                {progress.membership ? (
                  <p className="mb-4 text-sm text-afc-soft-grey">
                    {progress.membership.planName} list price {progress.membership.currency} {progress.membership.listPrice}.
                    Their price is {progress.membership.currency} {progress.membership.price}.
                  </p>
                ) : (
                  <p className="mb-4 text-sm text-afc-soft-grey">This athlete has no active membership yet. The discount is stored and will apply when they do.</p>
                )}
                <form className="grid gap-3" onSubmit={saveDiscount}>
                  <label className="flex flex-col gap-2 text-sm font-medium text-afc-light-grey">
                    Discount type
                    <select
                      className="min-h-[48px] rounded-lg border border-afc-border-grey bg-afc-black/50 px-4 text-afc-white"
                      value={discountType}
                      onChange={(event) => setDiscountType(event.target.value as "PERCENT" | "FIXED")}
                    >
                      <option value="PERCENT">Percent</option>
                      <option value="FIXED">Fixed amount</option>
                    </select>
                  </label>
                  <Input label="Value" type="number" step="0.01" value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} required />
                  <Input label="Note" value={discountNote} onChange={(event) => setDiscountNote(event.target.value)} />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" loading={saving}>Save discount</Button>
                    {progress.discount ? (
                      <Button type="button" variant="secondary" onClick={() => void clearDiscount()}>Remove</Button>
                    ) : null}
                  </div>
                </form>
              </Card>
              <Card title="Body record" subtitle="Latest measurements">
                {progress.measurements.length ? (
                  <ul className="space-y-3 text-sm">
                    {progress.measurements.map((item) => (
                      <li key={item.id} className="border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                        <p className="text-afc-white">{formatWhen(item.measuredAt)} · {item.weightKg} kg{item.bmi ? ` · BMI ${item.bmi}` : ""}</p>
                        {item.coachAssessment ? <p className="text-afc-soft-grey">{item.coachAssessment}</p> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-afc-soft-grey">No measurements yet.</p>
                )}
              </Card>
              <Card title="Watch and daily totals" subtitle="Linked devices and saved readings">
                <ul className="mb-4 space-y-2 text-sm">
                  {progress.wearables.connections.length ? progress.wearables.connections.map((item) => (
                    <li key={item.id} className="text-afc-white">{item.label} · {item.status}{item.deviceLabel ? ` · ${item.deviceLabel}` : ""}</li>
                  )) : <li className="text-afc-soft-grey">No watch linked. Daily totals entered here are stored as a manual record.</li>}
                </ul>
                <ul className="space-y-2 text-sm">
                  {progress.wearables.metrics.slice(0, 8).map((item) => (
                    <li key={item.id} className="text-afc-light-grey">
                      {item.metricType.replaceAll("_", " ")} {item.value} {item.unit} · {item.source} · {formatWhen(item.recordedAt)}
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          ) : loading ? (
            <p className="text-sm text-afc-soft-grey">Loading progress…</p>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}

export default function OwnerProgressPage() {
  return (
    <AuthGuard requiredRole="OWNER">
      <OwnerProgressContent />
    </AuthGuard>
  );
}
