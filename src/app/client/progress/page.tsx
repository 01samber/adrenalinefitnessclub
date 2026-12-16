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
import { ApiClientError, apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { clientSidebarItems } from "@/lib/client-sidebar";
import { formatClientCurrency } from "@/lib/client-utils";
import type { MembershipQuote } from "@/types/api";

interface ProgressPayload {
  measurements: {
    id: string;
    measuredAt: string;
    weightKg: string;
    bmi: string | null;
    coachAssessment: string | null;
  }[];
  wearables: {
    choices: { provider: "APPLE_HEALTH" | "HEALTH_CONNECT"; label: string; detail: string }[];
    connections: { id: string; provider: string; label: string; status: string; deviceLabel: string | null }[];
    metrics: { id: string; metricType: string; value: string; unit: string; recordedAt: string; source: string }[];
  };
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
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [steps, setSteps] = useState("");
  const [heartRate, setHeartRate] = useState("");
  const [calories, setCalories] = useState("");
  const [sleepHours, setSleepHours] = useState("");
  const [connectUrl, setConnectUrl] = useState("");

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

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("watch") === "connected") {
      setNotice("The watch is connected. New totals arrive on their own.");
    }
    if (params.get("watch") === "failed") {
      setError(
        params.get("reason") === "outside_of_mobile"
          ? "Open the connect link on the phone that has the watch."
          : "The watch did not connect. Open the link on the phone and allow health access.",
      );
    }
  }, []);

  const connected = data?.wearables.connections.find((item) => item.status === "CONNECTED");

  async function addWatch(provider: "APPLE_HEALTH" | "HEALTH_CONNECT", label: string) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiPost<{ url: string }>("/api/client/wearables", { provider, deviceLabel: label });
      const onPhone = /iPhone|iPad|Android/i.test(navigator.userAgent);
      if (onPhone) {
        window.location.assign(result.url);
        return;
      }
      setConnectUrl(result.url);
      setNotice("Open this link on the phone that has the watch. It expires in 3 minutes. After health access is allowed, totals sync on their own.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not add the watch.");
    } finally {
      setSaving(false);
    }
  }

  async function removeWatch(connectionId: string) {
    setSaving(true);
    try {
      await apiDelete(`/api/client/wearables?connectionId=${connectionId}`);
      setNotice("Watch removed.");
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not remove the watch.");
    } finally {
      setSaving(false);
    }
  }

  async function saveReading(event: React.FormEvent) {
    event.preventDefault();
    if (!connected) return;
    setSaving(true);
    setError("");
    try {
      await apiPatch("/api/client/wearables", {
        source: connected.provider,
        ...(steps ? { steps: Number(steps) } : {}),
        ...(heartRate ? { heartRateBpm: Number(heartRate) } : {}),
        ...(calories ? { calories: Number(calories) } : {}),
        ...(sleepHours ? { sleepHours: Number(sleepHours) } : {}),
      });
      setSteps("");
      setHeartRate("");
      setCalories("");
      setSleepHours("");
      setNotice("Today’s watch totals are on your progress.");
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save the watch totals.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Progress"
      subtitle="What you have come to"
      sidebarItems={clientSidebarItems}
      brandSubtitle="Athlete"
    >
      {error && !data ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand
            kicker="Your record"
            headline="Add an Apple Watch or a Samsung Galaxy Watch, or follow the progress your coach enters."
            detail="Connect the watch once on the phone. After that, steps, heart rate, calories, and sleep arrive automatically."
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
                  You pay {formatClientCurrency(data.membership.price, data.membership.currency)}.
                </p>
              ) : (
                <p className="mt-2 text-sm text-afc-soft-grey">You pay the list price. A private discount, if Anwar gives you one, appears only here.</p>
              )}
            </Card>
          ) : null}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Add a watch" subtitle="One link per watch type">
              <div className="space-y-4">
                {(data?.wearables.choices ?? []).map((choice) => {
                  const existing = data?.wearables.connections.find((item) => item.provider === choice.provider);
                  return (
                    <div key={choice.provider} className="rounded-xl border border-white/10 p-4">
                      <p className="font-medium text-afc-white">{choice.label}</p>
                      <p className="mt-1 text-sm text-afc-soft-grey">{choice.detail}</p>
                      <div className="mt-3">
                        {existing?.status === "CONNECTED" ? (
                          <Button variant="secondary" size="sm" disabled={saving} onClick={() => void removeWatch(existing.id)}>
                            Remove watch
                          </Button>
                        ) : (
                          <Button size="sm" disabled={saving || loading} onClick={() => void addWatch(choice.provider, choice.label)}>
                            Connect {choice.label}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
            <Card title="Automatic sync" subtitle={connected ? `${connected.label} is sending totals` : "Connect the watch on the phone"}>
              {connectUrl ? (
                <p className="mb-4 break-all text-sm text-afc-gold">{connectUrl}</p>
              ) : null}
              {connected ? (
                <form className="grid gap-3 sm:grid-cols-2" onSubmit={saveReading}>
                  <Input label="Steps" type="number" value={steps} onChange={(event) => setSteps(event.target.value)} />
                  <Input label="Heart rate" type="number" value={heartRate} onChange={(event) => setHeartRate(event.target.value)} />
                  <Input label="Calories" type="number" value={calories} onChange={(event) => setCalories(event.target.value)} />
                  <Input label="Sleep hours" type="number" step="0.1" value={sleepHours} onChange={(event) => setSleepHours(event.target.value)} />
                  <div className="sm:col-span-2">
                    <Button type="submit" variant="secondary" loading={saving}>Enter a total by hand</Button>
                  </div>
                </form>
              ) : (
                <p className="text-sm text-afc-soft-grey">Without a watch, Anwar enters your progress and it shows in the record below.</p>
              )}
            </Card>
            <Card title="Body progress" subtitle="Entered by your coach">
              {loading ? <p className="text-sm text-afc-soft-grey">Loading…</p> : data?.measurements.length ? (
                <ul className="space-y-3 text-sm">
                  {data.measurements.map((item) => (
                    <li key={item.id} className="border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                      <p className="text-afc-white">{formatWhen(item.measuredAt)} · {item.weightKg} kg{item.bmi ? ` · BMI ${item.bmi}` : ""}</p>
                      {item.coachAssessment ? <p className="text-afc-soft-grey">{item.coachAssessment}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-afc-soft-grey">No measurements yet.</p>}
            </Card>
            <Card title="Daily totals" subtitle="Watch readings and manual entries">
              {data?.wearables.metrics.length ? (
                <ul className="space-y-2 text-sm">
                  {data.wearables.metrics.map((item) => (
                    <li key={item.id} className="text-afc-light-grey">
                      {item.metricType.replaceAll("_", " ")} {item.value} {item.unit} · {formatWhen(item.recordedAt)}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-afc-soft-grey">No daily totals yet.</p>}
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
