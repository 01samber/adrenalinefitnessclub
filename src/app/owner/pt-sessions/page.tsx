"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { Input } from "@/components/ui/Input";
import { ApiClientError, apiGet, apiPut } from "@/lib/api-client";
import { ownerSidebarItems } from "@/lib/owner-sidebar";

interface PtOffer {
  id: string;
  name: string;
  price: string;
  currency: string;
}

function PtSessionContent() {
  const [offer, setOffer] = useState<PtOffer | null>(null);
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const result = await apiGet<{ offer: PtOffer | null }>("/api/owner/pt-session");
        if (cancelled) return;
        setOffer(result.offer);
        setPrice(result.offer?.price ?? "");
        setCurrency(result.offer?.currency ?? "USD");
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load the PT price.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiPut<{ offer: PtOffer }>("/api/owner/pt-session", {
        price: Number(price),
        currency,
      });
      setOffer(result.offer);
      setNotice("PT integrated session price saved. You can add it when you create a membership.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save the price.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="PT integrated session"
      subtitle="One price for the club"
      sidebarItems={ownerSidebarItems}
      brandSubtitle="Coach Mode"
    >
      {error && !offer && !loading ? (
        <ErrorState message={error} onRetry={() => window.location.reload()} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand
            kicker="Training"
            headline="Set the price of a PT integrated session."
            detail="When you create a membership, you can add this session. The athlete’s payment then includes the membership price and this amount."
          />
          {error ? <p className="text-sm text-afc-red">{error}</p> : null}
          {notice ? <p className="text-sm text-afc-green">{notice}</p> : null}
          <Card title="Session price" subtitle={loading ? "Loading…" : offer ? `${offer.currency} ${offer.price}` : "No price saved yet"}>
            <form className="grid max-w-md gap-3" onSubmit={save}>
              <Input label="Price" type="number" min="1" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} required />
              <Input label="Currency" value={currency} maxLength={3} onChange={(event) => setCurrency(event.target.value.toUpperCase())} />
              <Button type="submit" loading={saving || loading}>Save price</Button>
            </form>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function PtSessionPage() {
  return (
    <AuthGuard requiredRole="OWNER">
      <PtSessionContent />
    </AuthGuard>
  );
}
