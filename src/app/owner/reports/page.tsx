"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { Input } from "@/components/ui/Input";
import { StatCard } from "@/components/ui/StatCard";
import { ApiClientError, apiGet, apiPatch } from "@/lib/api-client";
import { ownerSidebarItems } from "@/lib/owner-sidebar";

interface PlanPrice {
  id: string;
  name: string;
  sessionsPerWeek: number;
  monthlyPrice: string;
  currency: string;
  status: "ACTIVE" | "INACTIVE";
}

interface AnalyticsData {
  clients: number;
  paidAmountThisMonth: string;
  paidCountThisMonth: number;
  sessionsThisMonth: number;
  completedSessions: number;
  measurementsThisMonth: number;
  connectedWatches: number;
  plans: PlanPrice[];
}

function OwnerAnalyticsContent() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingId, setSavingId] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError("");
      try {
        const result = await apiGet<AnalyticsData>("/api/owner/analytics");
        if (!cancelled) {
          setData(result);
          setPrices(Object.fromEntries(result.plans.map((plan) => [plan.id, plan.monthlyPrice])));
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load analytics.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function savePrice(plan: PlanPrice) {
    setSavingId(plan.id);
    setNotice("");
    setError("");
    try {
      await apiPatch(`/api/owner/plans/${plan.id}`, {
        monthlyPrice: prices[plan.id],
        currency: plan.currency,
      });
      setNotice(`${plan.name} is now ${plan.currency} ${prices[plan.id]} a month. Every member on that plan sees the new list price.`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save the price.");
      setLoading(false);
    } finally {
      setSavingId("");
    }
  }

  return (
    <AppShell
      title="Analytics"
      subtitle="Club numbers and membership prices"
      sidebarItems={ownerSidebarItems}
      brandSubtitle="Coach Mode"
    >
      {error && !data ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand
            kicker="Club"
            headline="Membership prices live here. A private discount is set on that athlete’s Progress page."
            detail="Customers see the list price on their membership. A discount appears only for the athlete it was given to."
          />
          <section className="afc-stat-grid">
            <StatCard label="Athletes" value={data?.clients ?? 0} loading={loading} accent="neutral" />
            <StatCard label="Cash this month" value={data ? `$${Number(data.paidAmountThisMonth).toFixed(0)}` : "—"} loading={loading} animateNumeric={false} accent="success" />
            <StatCard label="Sessions this month" value={data?.sessionsThisMonth ?? 0} loading={loading} />
            <StatCard label="Watches linked" value={data?.connectedWatches ?? 0} loading={loading} accent="neutral" />
          </section>
          {error ? <p className="text-sm text-afc-red">{error}</p> : null}
          {notice ? <p className="text-sm text-afc-green">{notice}</p> : null}
          <Card title="Membership prices" subtitle="These prices are what every customer sees for that plan">
            <div className="space-y-4">
              {(data?.plans ?? []).map((plan) => (
                <form
                  key={plan.id}
                  className="grid items-end gap-3 border-t border-white/10 py-4 first:border-t-0 md:grid-cols-[1fr_180px_auto]"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void savePrice(plan);
                  }}
                >
                  <div>
                    <p className="font-medium text-afc-white">{plan.name}</p>
                    <p className="text-xs text-afc-soft-grey">
                      {plan.sessionsPerWeek} sessions / week · {plan.status === "ACTIVE" ? "Active" : "Hidden"}
                    </p>
                  </div>
                  <Input
                    id={`plan-price-${plan.id}`}
                    label={`Monthly price (${plan.currency})`}
                    type="number"
                    min="1"
                    step="0.01"
                    value={prices[plan.id] ?? ""}
                    onChange={(event) => setPrices((current) => ({ ...current, [plan.id]: event.target.value }))}
                  />
                  <Button type="submit" loading={savingId === plan.id}>
                    Save price
                  </Button>
                </form>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function OwnerAnalyticsPage() {
  return (
    <AuthGuard requiredRole="OWNER">
      <OwnerAnalyticsContent />
    </AuthGuard>
  );
}
