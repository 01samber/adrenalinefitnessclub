"use client";

import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { HeroBand } from "@/components/ui/HeroBand";
import { WeeklyScheduleBoard } from "@/components/schedule/WeeklyScheduleBoard";
import { ApiClientError, apiGet, apiPatch } from "@/lib/api-client";
import { countLabel } from "@/lib/count-label";
import { ownerSidebarItems } from "@/lib/owner-sidebar";

interface SessionRow {
  id: string;
  status: string;
  startTime: string;
  endTime: string;
  notes: string | null;
  client: { id: string; fullName: string; email: string };
}

interface SessionList {
  items: SessionRow[];
  pagination: { total: number };
}

function formatWhen(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function OwnerSessionsContent() {
  const [data, setData] = useState<SessionList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError("");
      try {
        const result = await apiGet<SessionList>("/api/owner/bookings?limit=50");
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load sessions.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function decide(id: string, action: "approve" | "reject" | "cancel") {
    setBusyId(id);
    setError("");
    try {
      await apiPatch(`/api/owner/bookings/${id}/${action}`, {});
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update the session.");
      setLoading(false);
    } finally {
      setBusyId("");
    }
  }

  return (
    <AppShell
      title="Sessions"
      subtitle="Booked training"
      sidebarItems={ownerSidebarItems}
      brandSubtitle="Coach Mode"
    >
      {error && !data ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />
      ) : (
        <div className="afc-page-stack space-y-6">
          <HeroBand
            kicker="Schedule"
            headline="The live gym timetable, with every athlete's name."
            detail={loading ? "Loading the book…" : `${countLabel(data?.pagination.total ?? 0, "session")} on file.`}
          />
          {error ? <p className="text-sm text-afc-red">{error}</p> : null}
          <WeeklyScheduleBoard mode="owner" />
          <Card title="Session book" subtitle="Approve a request or close a session that will not happen">
            {loading ? (
              <p className="text-sm text-afc-soft-grey">Loading sessions…</p>
            ) : data?.items.length ? (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead className="text-xs uppercase tracking-wider text-afc-soft-grey">
                      <tr>
                        <th className="py-3 pr-4">Athlete</th>
                        <th className="py-3 pr-4">When</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((session) => (
                        <tr key={session.id} className="border-t border-white/10">
                          <td className="py-3 pr-4">
                            <p className="font-medium text-afc-white">{session.client.fullName}</p>
                            <p className="text-xs text-afc-soft-grey">{session.client.email}</p>
                          </td>
                          <td className="py-3 pr-4 text-afc-light-grey">
                            {formatWhen(session.startTime)} – {formatWhen(session.endTime)}
                          </td>
                          <td className="py-3 pr-4 text-afc-gold">{session.status}</td>
                          <td className="py-3">
                            <div className="flex flex-wrap gap-2">
                              {session.status === "REQUESTED" ? (
                                <>
                                  <Button size="sm" variant="success" disabled={busyId === session.id} onClick={() => decide(session.id, "approve")}>
                                    Approve
                                  </Button>
                                  <Button size="sm" variant="danger" disabled={busyId === session.id} onClick={() => decide(session.id, "reject")}>
                                    Reject
                                  </Button>
                                </>
                              ) : null}
                              {session.status === "APPROVED" ? (
                                <Button size="sm" variant="secondary" disabled={busyId === session.id} onClick={() => decide(session.id, "cancel")}>
                                  Cancel
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="space-y-3 md:hidden">
                  {data.items.map((session) => (
                    <li key={session.id} className="rounded-xl border border-white/10 p-3">
                      <p className="font-medium text-afc-white">{session.client.fullName}</p>
                      <p className="text-xs text-afc-soft-grey">{session.client.email}</p>
                      <p className="mt-2 text-sm text-afc-light-grey">
                        {formatWhen(session.startTime)} – {formatWhen(session.endTime)}
                      </p>
                      <p className="mt-1 text-sm text-afc-gold">{session.status}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {session.status === "REQUESTED" ? (
                          <>
                            <Button size="md" variant="success" disabled={busyId === session.id} onClick={() => decide(session.id, "approve")}>
                              Approve
                            </Button>
                            <Button size="md" variant="danger" disabled={busyId === session.id} onClick={() => decide(session.id, "reject")}>
                              Reject
                            </Button>
                          </>
                        ) : null}
                        {session.status === "APPROVED" ? (
                          <Button size="md" variant="secondary" disabled={busyId === session.id} onClick={() => decide(session.id, "cancel")}>
                            Cancel
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-sm text-afc-soft-grey">No sessions have been booked yet.</p>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}

export default function OwnerSessionsPage() {
  return (
    <AuthGuard requiredRole="OWNER">
      <OwnerSessionsContent />
    </AuthGuard>
  );
}
