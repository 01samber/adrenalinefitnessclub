"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { apiGet } from "@/lib/api-client";
import { clientSidebarItems } from "@/lib/client-sidebar";
import { formatClientCurrency, formatClientDate } from "@/lib/client-utils";
import { countLabel } from "@/lib/count-label";

interface PaymentRow {
  id: string;
  amount: string;
  currency: string;
  status: string;
  dueDate: string;
  paymentDate: string | null;
  paymentMethod: string;
  notes: string | null;
}

function ClientPaymentsContent() {
  const [items, setItems] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const result = await apiGet<{ items: PaymentRow[] }>("/api/client/payments?limit=50");
        if (!cancelled) setItems(result.items);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load payments.");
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
      title="Payments"
      subtitle="Cash membership"
      sidebarItems={clientSidebarItems}
      brandSubtitle="Athlete"
    >
      {error && !items.length ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand
            kicker="Membership"
            headline="Your cash payments."
            detail="The amount follows the membership Anwar chose for you, including a private discount and a PT integrated session when that membership includes one."
          />
          <Card title="Payment history" subtitle={loading ? "Loading…" : countLabel(items.length, "record")}>
            {items.length ? (
              <ul className="space-y-3 text-sm">
                {items.map((item) => (
                  <li key={item.id} className="border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                    <p className="text-afc-white">
                      {formatClientCurrency(item.amount, item.currency)} · {item.status} · cash
                    </p>
                    <p className="text-afc-soft-grey">
                      Due {formatClientDate(item.dueDate)}
                      {item.paymentDate ? ` · Paid ${formatClientDate(item.paymentDate)}` : ""}
                    </p>
                    {item.notes ? <p className="text-afc-light-grey">{item.notes}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-afc-soft-grey">{loading ? "Loading…" : "No payments yet."}</p>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function ClientPaymentsPage() {
  return (
    <AuthGuard requiredRole="CLIENT">
      <ClientPaymentsContent />
    </AuthGuard>
  );
}
