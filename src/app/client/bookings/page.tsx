"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { WeeklyScheduleBoard } from "@/components/schedule/WeeklyScheduleBoard";
import { apiGet } from "@/lib/api-client";
import { clientSidebarItems } from "@/lib/client-sidebar";

interface BookingRow {
  id: string;
  status: string;
  startTime: string;
  endTime: string;
  notes: string | null;
}

function formatWhen(value: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function ClientSessionsContent() {
  const [items, setItems] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const result = await apiGet<{ items: BookingRow[] }>("/api/client/bookings?limit=50");
        if (!cancelled) setItems(result.items);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load sessions.");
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
    <AppShell title="Sessions" subtitle="Your training times" sidebarItems={clientSidebarItems} brandSubtitle="Athlete">
      {error ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand kicker="Schedule" headline="The live gym timetable." detail="Every training time is on the board. You see how many athletes are there, and your own time is marked You." />
          <WeeklyScheduleBoard mode="client" />
          <Card title="One-off sessions">
            {loading ? <p className="text-sm text-afc-soft-grey">Loading sessions…</p> : items.length ? (
              <ul className="space-y-3 text-sm">
                {items.map((item) => (
                  <li key={item.id} className="border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                    <p className="text-afc-white">{formatWhen(item.startTime)} – {formatWhen(item.endTime)}</p>
                    <p className="text-afc-gold">{item.status}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-afc-soft-grey">No sessions yet.</p>}
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function ClientSessionsPage() {
  return (
    <AuthGuard requiredRole="CLIENT">
      <ClientSessionsContent />
    </AuthGuard>
  );
}
