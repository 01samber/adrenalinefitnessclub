"use client";

import { useEffect, useRef, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppleWatchProcedure } from "@/components/progress/AppleWatchProcedure";
import { measurementToOkokValues, OkokDetails } from "@/components/progress/OkokDetails";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ApiClientError, apiDelete, apiGet, apiPost, apiPostForm, apiPut } from "@/lib/api-client";
import { ownerSidebarItems } from "@/lib/owner-sidebar";
import {
  EMPTY_OKOK_DRAFT,
  EMPTY_OKOK_RATINGS,
  OKOK_FIELDS,
  type OkokDraft,
  type OkokFieldKey,
  type OkokRatings,
} from "@/types/okok";
import type { MembershipQuote } from "@/types/api";

const OWNER_OKOK_PROCEDURE = {
  title: "How an OKOK reading is saved",
  summary: "You import the screenshot. The athlete can view the saved reading.",
  steps: [
    {
      position: 1,
      title: "Athlete weighs in",
      instruction: "The athlete steps on the OKOK scale and waits until OKOK International shows the full reading.",
    },
    {
      position: 2,
      title: "Import the screenshot",
      instruction: "Import a screenshot of that OKOK reading. The numbers fill the scale labels, then you save them.",
    },
    {
      position: 3,
      title: "Athlete views progress",
      instruction: "The saved OKOK details appear for the athlete in the same order as the scale: weight, BMI, fat, muscle, water, V-fat, and basal metabolism.",
    },
  ],
};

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
  athlete: Athlete & { heightCm: string | null };
  measurements: Measurement[];
  membership: MembershipQuote | null;
  discount: { discountType: "PERCENT" | "FIXED"; value: string; note: string | null } | null;
}

function formatWhen(value: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function figureText(value: number | null, digits: number) {
  return value == null ? "" : value.toFixed(digits);
}

function OwnerProgressContent() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [clientId, setClientId] = useState("");
  const [progress, setProgress] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [draft, setDraft] = useState<OkokDraft>(EMPTY_OKOK_DRAFT);
  const [ratings, setRatings] = useState<OkokRatings>(EMPTY_OKOK_RATINGS);
  const [assessment, setAssessment] = useState("");
  const [scanning, setScanning] = useState(false);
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

  function fillFromScan(reading: {
    weightKg: number | null;
    bmi: number | null;
    bodyFatPercentage: number | null;
    bodyFatKg: number | null;
    skeletalMusclePercentage: number | null;
    skeletalMuscleKg: number | null;
    musclePercentage: number | null;
    muscleKg: number | null;
    waterPercentage: number | null;
    waterKg: number | null;
    visceralFatKg: number | null;
    basalMetabolicRate: number | null;
    ratings: OkokRatings;
  }) {
    const next = { ...EMPTY_OKOK_DRAFT };
    for (const field of OKOK_FIELDS) {
      next[field.key] = figureText(reading[field.key], field.digits);
    }
    setDraft(next);
    setRatings(reading.ratings);
  }

  async function importScreenshot(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setScanning(true);
    setError("");
    setNotice("");
    try {
      const body = new FormData();
      body.set("image", file);
      const reading = await apiPostForm<Parameters<typeof fillFromScan>[0]>("/api/owner/progress/scan", body);
      fillFromScan(reading);
      setNotice("OKOK screenshot read. Check the figures, then save the reading.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not read the screenshot.");
    } finally {
      setScanning(false);
    }
  }

  async function saveProgress(event: React.FormEvent) {
    event.preventDefault();
    if (!clientId) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = { clientId };
      for (const field of OKOK_FIELDS) {
        const raw = draft[field.key].trim();
        if (!raw) continue;
        const numeric = Number(raw);
        if (!Number.isFinite(numeric)) continue;
        payload[field.key] = field.key === "basalMetabolicRate" ? Math.round(numeric) : numeric;
      }
      if (Object.values(ratings).some(Boolean)) payload.okokRatings = ratings;
      if (assessment.trim()) payload.coachAssessment = assessment.trim();
      await apiPost("/api/owner/progress", payload);
      setDraft(EMPTY_OKOK_DRAFT);
      setRatings(EMPTY_OKOK_RATINGS);
      setAssessment("");
      setNotice("OKOK reading saved. This athlete can see it on their Progress page.");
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
      subtitle="OKOK readings"
      sidebarItems={ownerSidebarItems}
      brandSubtitle="Coach Mode"
    >
      {error && !athletes.length && !loading ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand
            kicker="Athletes"
            headline="Import an OKOK screenshot. The details list fills in."
            detail="Only you can import. Athletes can view the saved reading. The list matches the OKOK Details screen: weight, BMI, fat, muscle, water, V-fat, and basal metabolism, with the status under each number."
          />
          <AppleWatchProcedure procedure={OWNER_OKOK_PROCEDURE} />
          <div className="max-w-md">
            <Select
              id="progress-athlete"
              label="Athlete"
              value={clientId}
              usePlaceholderOption={false}
              options={athletes.map((athlete) => ({
                value: athlete.id,
                label: athlete.fullName,
              }))}
              onChange={(next) => {
                setLoading(true);
                setClientId(next);
              }}
            />
          </div>
          {error ? <p className="text-sm text-afc-red">{error}</p> : null}
          {notice ? <p className="text-sm text-afc-green">{notice}</p> : null}
          {clientId ? (
            <Card title="OKOK details" subtitle={progress?.athlete.fullName ?? "Choose a screenshot of the OKOK Details screen"}>
              <form className="space-y-4" onSubmit={saveProgress}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => void importScreenshot(event)}
                />
                <Button
                  type="button"
                  fullWidth
                  loading={scanning}
                  disabled={saving}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Import OKOK screenshot
                </Button>
                <OkokDetails
                  editable
                  values={draft}
                  ratings={ratings}
                  onChange={(key: OkokFieldKey, value) => setDraft((current) => ({ ...current, [key]: value }))}
                />
                <Input label="Coach note" value={assessment} onChange={(event) => setAssessment(event.target.value)} />
                <Button type="submit" loading={saving} disabled={scanning}>Save progress</Button>
              </form>
            </Card>
          ) : null}
          {progress ? (
            <div className="grid gap-5 lg:grid-cols-2">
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
                  <Select
                    id="progress-discount-type"
                    label="Discount type"
                    value={discountType}
                    usePlaceholderOption={false}
                    options={[
                      { value: "PERCENT", label: "Percent" },
                      { value: "FIXED", label: "Fixed amount" },
                    ]}
                    onChange={(next) => setDiscountType(next as "PERCENT" | "FIXED")}
                  />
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
              <Card title="Saved readings" subtitle="Newest first">
                {progress.measurements.length ? (
                  <ul className="space-y-6">
                    {progress.measurements.map((item) => (
                      <li key={item.id}>
                        <p className="mb-2 text-sm text-afc-white">{formatWhen(item.measuredAt)}</p>
                        <OkokDetails values={measurementToOkokValues(item)} ratings={item.okokRatings} />
                        {item.coachAssessment ? <p className="mt-2 text-sm text-afc-soft-grey">{item.coachAssessment}</p> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-afc-soft-grey">No measurements yet.</p>
                )}
              </Card>
              <Card title="Membership price" subtitle="What this athlete pays">
                {progress.membership ? (
                  <div className="space-y-2 text-sm text-afc-light-grey">
                    <p>List price {progress.membership.currency} {progress.membership.listPrice}</p>
                    {progress.membership.ptPrice ? (
                      <p>{progress.membership.ptName ?? "PT integrated session"} {progress.membership.currency} {progress.membership.ptPrice}</p>
                    ) : null}
                    <p className="text-afc-white">Due {progress.membership.currency} {progress.membership.price}</p>
                  </div>
                ) : (
                  <p className="text-sm text-afc-soft-grey">No active membership.</p>
                )}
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
