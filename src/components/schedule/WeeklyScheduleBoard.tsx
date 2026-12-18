"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ApiClientError, apiDelete, apiGet, apiPatch } from "@/lib/api-client";
import { SESSION_TIMES, WEEK_DAYS, occupancyText } from "@/lib/weekly-schedule";

interface OwnerSession {
  id: string;
  dayOfWeek: number;
  startMinutes: number;
  client: { id: string; fullName: string };
  others: number;
}

interface ClientSession {
  id: string;
  dayOfWeek: number;
  startMinutes: number;
  others: number;
}

interface Draft {
  id: string;
  dayOfWeek: number;
  startMinutes: number;
  athleteName?: string;
}

function SlotCrowd({
  mode,
  dayOfWeek,
  startMinutes,
  excludeSessionId,
}: {
  mode: "owner" | "client";
  dayOfWeek: number;
  startMinutes: number;
  excludeSessionId: string;
}) {
  const [line, setLine] = useState("Checking the gym…");

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const path =
        mode === "owner" ? "/api/owner/schedule/occupancy" : "/api/client/schedule/occupancy";
      void apiGet<{ count: number; athletes?: { fullName: string }[] }>(
        `${path}?dayOfWeek=${dayOfWeek}&startMinutes=${startMinutes}&excludeSessionId=${excludeSessionId}`,
      )
        .then((result) => {
          if (cancelled) return;
          if (mode === "owner") {
            const names = (result.athletes ?? []).map((athlete) => athlete.fullName);
            setLine(
              result.count === 0
                ? "No other athletes at this time."
                : `${result.count} other athlete${result.count === 1 ? "" : "s"}: ${names.join(", ")}`,
            );
            return;
          }
          setLine(occupancyText(result.count));
        })
        .catch(() => {
          if (!cancelled) setLine("Could not check this time.");
        });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [dayOfWeek, excludeSessionId, mode, startMinutes]);

  return <p className="text-xs text-afc-muted">{line}</p>;
}

export function WeeklyScheduleBoard({ mode }: { mode: "owner" | "client" }) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError("");
      try {
        if (mode === "owner") {
          const result = await apiGet<{ items: OwnerSession[] }>("/api/owner/schedule");
          if (cancelled) return;
          setDrafts(
            result.items.map((item) => ({
              id: item.id,
              dayOfWeek: item.dayOfWeek,
              startMinutes: item.startMinutes,
              athleteName: item.client.fullName,
            })),
          );
        } else {
          const result = await apiGet<{ items: ClientSession[] }>("/api/client/schedule");
          if (cancelled) return;
          setDrafts(
            result.items.map((item) => ({
              id: item.id,
              dayOfWeek: item.dayOfWeek,
              startMinutes: item.startMinutes,
            })),
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the weekly schedule.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [mode, reloadKey]);

  function updateDraft(id: string, patch: Partial<Draft>) {
    setDrafts((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function save(draft: Draft) {
    setBusyId(draft.id);
    setError("");
    const path =
      mode === "owner"
        ? `/api/owner/schedule/${draft.id}`
        : `/api/client/schedule/${draft.id}`;
    try {
      await apiPatch(path, { dayOfWeek: draft.dayOfWeek, startMinutes: draft.startMinutes });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not reschedule this time.");
    } finally {
      setBusyId("");
    }
  }

  async function remove(draft: Draft) {
    if (!window.confirm(`Delete ${draft.athleteName ?? "this"} training time?`)) return;
    setBusyId(draft.id);
    setError("");
    try {
      await apiDelete(`/api/owner/schedule/${draft.id}`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not delete this time.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <Card
      title="Weekly schedule"
      subtitle={
        mode === "owner"
          ? "Athlete names and how many people share each time"
          : "Your training times. You see how many other athletes are in the gym, not their names."
      }
    >
      {error ? <p className="mb-3 text-sm text-red-300">{error}</p> : null}
      {loading ? (
        <p className="text-sm text-afc-soft-grey">Loading the weekly schedule…</p>
      ) : drafts.length === 0 ? (
        <p className="text-sm text-afc-soft-grey">No weekly training times yet.</p>
      ) : (
        <ul className="space-y-4">
          {drafts.map((draft) => (
            <li key={draft.id} className="border-t border-white/10 pt-4 first:border-t-0 first:pt-0">
              {draft.athleteName ? (
                <p className="mb-2 text-sm font-semibold text-afc-white">{draft.athleteName}</p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <label className="text-xs font-semibold uppercase tracking-wide text-afc-muted">
                  Day
                  <select
                    className="mt-1 w-full rounded-lg border border-afc-border bg-afc-black px-3 py-2 text-sm text-afc-white"
                    value={draft.dayOfWeek}
                    onChange={(event) => updateDraft(draft.id, { dayOfWeek: Number(event.target.value) })}
                  >
                    {WEEK_DAYS.map((day) => (
                      <option key={day.value} value={day.value}>
                        {day.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-afc-muted">
                  Time
                  <select
                    className="mt-1 w-full rounded-lg border border-afc-border bg-afc-black px-3 py-2 text-sm text-afc-white"
                    value={draft.startMinutes}
                    onChange={(event) =>
                      updateDraft(draft.id, { startMinutes: Number(event.target.value) })
                    }
                  >
                    {SESSION_TIMES.map((time) => (
                      <option key={time.value} value={time.value}>
                        {time.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === draft.id}
                    onClick={() => void save(draft)}
                  >
                    Reschedule
                  </Button>
                  {mode === "owner" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={busyId === draft.id}
                      onClick={() => void remove(draft)}
                    >
                      Delete
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="mt-2">
                <SlotCrowd
                  mode={mode}
                  dayOfWeek={draft.dayOfWeek}
                  startMinutes={draft.startMinutes}
                  excludeSessionId={draft.id}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
