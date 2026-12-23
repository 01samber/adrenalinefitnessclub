"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { ApiClientError, apiGet, apiPatch } from "@/lib/api-client";
import { clientSidebarItems } from "@/lib/client-sidebar";
import { countLabel } from "@/lib/count-label";

interface AlertRow {
  id: string;
  title: string;
  message: string;
  status: string;
  createdAt: string;
}

function formatWhen(value: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function ClientAlertsContent() {
  const [items, setItems] = useState<AlertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const result = await apiGet<AlertRow[]>("/api/client/notifications");
        if (!cancelled) setItems(result);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load alerts.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function markRead(id: string) {
    setSavingId(id);
    setError("");
    try {
      await apiPatch(`/api/client/notifications/${id}/read`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not mark the alert as read.");
    } finally {
      setSavingId("");
    }
  }

  return (
    <AppShell
      title="Alerts"
      subtitle="Club notices"
      sidebarItems={clientSidebarItems}
      brandSubtitle="Athlete"
    >
      {error && !items.length ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand
            kicker="Notices"
            headline="Membership reminders and club alerts."
            detail="A reminder arrives three days before a paid membership ends. Paying in cash is what keeps access open."
          />
          {error ? <p className="text-sm text-afc-red">{error}</p> : null}
          <Card title="Alerts" subtitle={loading ? "Loading…" : countLabel(items.length, "notice")}>
            {items.length ? (
              <ul className="space-y-4 text-sm">
                {items.map((item) => (
                  <li key={item.id} className="border-t border-white/10 pt-4 first:border-t-0 first:pt-0">
                    <p className="font-medium text-afc-white">{item.title}</p>
                    <p className="mt-1 text-afc-light-grey">{item.message}</p>
                    <p className="mt-1 text-afc-soft-grey">{formatWhen(item.createdAt)} · {item.status}</p>
                    {item.status === "UNREAD" ? (
                      <div className="mt-3">
                        <Button size="sm" variant="secondary" loading={savingId === item.id} onClick={() => void markRead(item.id)}>
                          Mark as read
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-afc-soft-grey">{loading ? "Loading…" : "No alerts yet."}</p>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function ClientAlertsPage() {
  return (
    <AuthGuard requiredRole="CLIENT">
      <ClientAlertsContent />
    </AuthGuard>
  );
}
