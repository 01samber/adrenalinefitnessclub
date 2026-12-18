"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { ApiClientError, apiDelete, apiGet, apiPatch } from "@/lib/api-client";
import { formatRemaining } from "@/lib/gym-clock";
import { SESSION_TIMES, WEEK_DAYS, occupancyText } from "@/lib/weekly-schedule";

const REFRESH_MS = 15000;

interface BoardAthlete {
  id: string;
  fullName: string;
  sessionId: string;
}

interface BoardSlot {
  dayOfWeek: number;
  startMinutes: number;
  count: number;
  mine: boolean;
  sessionId: string | null;
  athletes?: BoardAthlete[];
}

interface NextAppointment {
  status: "now" | "upcoming";
  startsAt: string;
  endsAt: string;
  dayLabel: string;
  timeLabel: string;
  count: number;
  athletes?: BoardAthlete[];
}

interface ScheduleBoard {
  updatedAt: string;
  today: string;
  todayDayOfWeek: number;
  days: { value: number; label: string }[];
  times: { value: number; label: string }[];
  slots: BoardSlot[];
  nextAppointment: NextAppointment | null;
}

interface Draft {
  sessionId: string;
  name?: string;
  dayOfWeek: number;
  startMinutes: number;
}

function slotKey(dayOfWeek: number, startMinutes: number) {
  return `${dayOfWeek}:${startMinutes}`;
}

function namesPreview(athletes: BoardAthlete[] | undefined) {
  if (!athletes?.length) return "";
  const shown = athletes.slice(0, 2).map((athlete) => athlete.fullName.split(" ")[0]);
  const extra = athletes.length - shown.length;
  return extra > 0 ? `${shown.join(", ")} +${extra}` : shown.join(", ");
}

function updatedLabel(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Beirut",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function WeeklyScheduleBoard({ mode }: { mode: "owner" | "client" }) {
  const [board, setBoard] = useState<ScheduleBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busyId, setBusyId] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [phoneDay, setPhoneDay] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    const path = mode === "owner" ? "/api/owner/schedule/board" : "/api/client/schedule/board";
    const result = await apiGet<ScheduleBoard>(path);
    setBoard(result);
    setError("");
  }, [mode]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        await load();
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the live schedule.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void run();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load().catch(() => undefined);
      }
    }, REFRESH_MS);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearInterval(tick);
    };
  }, [load, reloadKey]);

  useEffect(() => {
    if (board?.todayDayOfWeek && phoneDay === 0) {
      setPhoneDay(board.todayDayOfWeek);
    }
  }, [board, phoneDay]);

  const byKey = useMemo(() => {
    const map = new Map<string, BoardSlot>();
    for (const slot of board?.slots ?? []) {
      map.set(slotKey(slot.dayOfWeek, slot.startMinutes), slot);
    }
    return map;
  }, [board]);

  const selectedSlot = selected ? byKey.get(selected) : undefined;
  const activePhoneDay = phoneDay || board?.todayDayOfWeek || 1;
  const next = board?.nextAppointment ?? null;
  const nextLeft = next
    ? Math.max(0, new Date(next.status === "now" ? next.endsAt : next.startsAt).getTime() - now)
    : 0;

  function openSlot(slot: BoardSlot) {
    const key = slotKey(slot.dayOfWeek, slot.startMinutes);
    setSelected(key);
    if (mode === "owner") {
      setDrafts(
        (slot.athletes ?? []).map((athlete) => ({
          sessionId: athlete.sessionId,
          name: athlete.fullName,
          dayOfWeek: slot.dayOfWeek,
          startMinutes: slot.startMinutes,
        })),
      );
      return;
    }
    setDrafts(
      slot.sessionId
        ? [{ sessionId: slot.sessionId, dayOfWeek: slot.dayOfWeek, startMinutes: slot.startMinutes }]
        : [],
    );
  }

  async function save(draft: Draft) {
    setBusyId(draft.sessionId);
    setError("");
    const path =
      mode === "owner"
        ? `/api/owner/schedule/${draft.sessionId}`
        : `/api/client/schedule/${draft.sessionId}`;
    try {
      await apiPatch(path, { dayOfWeek: draft.dayOfWeek, startMinutes: draft.startMinutes });
      setSelected("");
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not reschedule this time.");
    } finally {
      setBusyId("");
    }
  }

  async function remove(draft: Draft) {
    if (!window.confirm(`Delete ${draft.name ?? "this"} training time?`)) return;
    setBusyId(draft.sessionId);
    setError("");
    try {
      await apiDelete(`/api/owner/schedule/${draft.sessionId}`);
      setSelected("");
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not delete this time.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <Card
      title="Live gym schedule"
      subtitle={
        mode === "owner"
          ? "Every weekly training time. You see the athlete names."
          : "Every weekly training time. You see how many athletes are in the gym, not their names."
      }
      headerAction={
        <span className="afc-live-board__status">
          <span className="afc-live-board__dot" aria-hidden />
          {board ? `Live · ${updatedLabel(board.updatedAt)}` : "Live"}
        </span>
      }
    >
      {error ? <p className="mb-3 text-sm text-red-300">{error}</p> : null}
      {next ? (
        <div className="afc-live-board__next">
          <div>
            <p className="afc-live-board__next-kicker">
              {next.status === "now" ? "Time left in this appointment" : "Time left until the next appointment"}
            </p>
            <p className="afc-live-board__next-when">
              {next.dayLabel} {next.timeLabel}
              {mode === "owner" && next.athletes?.length
                ? ` · ${next.athletes.map((athlete) => athlete.fullName).join(", ")}`
                : ""}
            </p>
          </div>
          <p className="afc-live-board__next-left">{formatRemaining(nextLeft)}</p>
        </div>
      ) : board ? (
        <p className="mb-3 text-sm text-afc-soft-grey">No upcoming appointment is booked.</p>
      ) : null}
      {loading && !board ? (
        <p className="text-sm text-afc-soft-grey">Loading the live schedule…</p>
      ) : (
        <>
        <div className="afc-live-board afc-live-board--week">
          <table className="afc-live-board__table">
            <thead>
              <tr>
                <th className="afc-live-board__time">Time</th>
                {board?.days.map((day) => (
                  <th
                    key={day.value}
                    className={
                      board.today === day.label.slice(0, 3)
                        ? "afc-live-board__day afc-live-board__day--today"
                        : "afc-live-board__day"
                    }
                  >
                    {day.label.slice(0, 3)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {board?.times.map((time) => (
                <tr key={time.value}>
                  <th className="afc-live-board__time">{time.label}</th>
                  {board.days.map((day) => {
                    const slot = byKey.get(slotKey(day.value, time.value));
                    const count = slot?.count ?? 0;
                    const key = slotKey(day.value, time.value);
                    const className = [
                      "afc-live-board__cell",
                      count > 0 ? "afc-live-board__cell--busy" : "",
                      slot?.mine ? "afc-live-board__cell--mine" : "",
                      selected === key ? "afc-live-board__cell--selected" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <td key={key}>
                        <button
                          type="button"
                          className={className}
                          onClick={() => slot && openSlot(slot)}
                        >
                          <span className="afc-live-board__count">{count === 0 ? "—" : count}</span>
                          {mode === "owner" && count > 0 ? (
                            <span className="afc-live-board__names">{namesPreview(slot?.athletes)}</span>
                          ) : null}
                          {mode === "client" && slot?.mine ? (
                            <span className="afc-live-board__names">You</span>
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="afc-live-board afc-live-board--phone">
          <div className="afc-live-board__days" role="tablist" aria-label="Day of the week">
            {board?.days.map((day) => (
              <button
                key={day.value}
                type="button"
                role="tab"
                aria-selected={activePhoneDay === day.value}
                className={
                  activePhoneDay === day.value
                    ? "afc-live-board__daychip afc-live-board__daychip--active"
                    : "afc-live-board__daychip"
                }
                onClick={() => setPhoneDay(day.value)}
              >
                {day.label.slice(0, 3)}
              </button>
            ))}
          </div>
          <ul className="afc-live-board__agenda">
            {board?.times.map((time) => {
              const slot = byKey.get(slotKey(activePhoneDay, time.value));
              const count = slot?.count ?? 0;
              const key = slotKey(activePhoneDay, time.value);
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={[
                      "afc-live-board__agenda-row",
                      count > 0 ? "afc-live-board__cell--busy" : "",
                      slot?.mine ? "afc-live-board__cell--mine" : "",
                      selected === key ? "afc-live-board__cell--selected" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => slot && openSlot(slot)}
                  >
                    <span className="afc-live-board__agenda-time">{time.label}</span>
                    <span className="afc-live-board__agenda-copy">
                      <span className="afc-live-board__count">{count === 0 ? "Free" : `${count} booked`}</span>
                      {mode === "owner" && count > 0 ? (
                        <span className="afc-live-board__names">{namesPreview(slot?.athletes)}</span>
                      ) : null}
                      {mode === "client" && slot?.mine ? (
                        <span className="afc-live-board__names">You</span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        </>
      )}

      {selectedSlot ? (
        <div className="afc-live-board__detail">
          <p className="text-sm font-semibold text-afc-white">
            {WEEK_DAYS.find((day) => day.value === selectedSlot.dayOfWeek)?.label}{" "}
            {SESSION_TIMES.find((time) => time.value === selectedSlot.startMinutes)?.label}
          </p>
          <p className="mt-1 text-sm text-afc-muted">
            {mode === "owner"
              ? `${selectedSlot.count} athlete${selectedSlot.count === 1 ? "" : "s"} booked`
              : selectedSlot.mine
                ? occupancyText(Math.max(0, selectedSlot.count - 1))
                : selectedSlot.count === 0
                  ? "Nobody is booked at this time."
                  : selectedSlot.count === 1
                    ? "1 athlete is booked at this time."
                    : `${selectedSlot.count} athletes are booked at this time.`}
          </p>
          {drafts.length === 0 ? (
            <p className="mt-3 text-sm text-afc-soft-grey">
              {mode === "client"
                ? "Choose one of your own times to move it. This slot shows the headcount only."
                : "Nobody is booked at this time."}
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {drafts.map((draft) => (
                <li key={draft.sessionId}>
                  {draft.name ? <p className="mb-2 text-sm font-semibold text-afc-white">{draft.name}</p> : null}
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <Select
                      id={`live-day-${draft.sessionId}`}
                      label="Day"
                      value={String(draft.dayOfWeek)}
                      usePlaceholderOption={false}
                      options={WEEK_DAYS.map((day) => ({ value: String(day.value), label: day.label }))}
                      onChange={(next) =>
                        setDrafts((current) =>
                          current.map((item) =>
                            item.sessionId === draft.sessionId ? { ...item, dayOfWeek: Number(next) } : item,
                          ),
                        )
                      }
                    />
                    <Select
                      id={`live-time-${draft.sessionId}`}
                      label="Time"
                      value={String(draft.startMinutes)}
                      usePlaceholderOption={false}
                      options={SESSION_TIMES.map((time) => ({ value: String(time.value), label: time.label }))}
                      onChange={(next) =>
                        setDrafts((current) =>
                          current.map((item) =>
                            item.sessionId === draft.sessionId
                              ? { ...item, startMinutes: Number(next) }
                              : item,
                          ),
                        )
                      }
                    />
                    <div className="afc-live-board__actions">
                      <Button type="button" size="md" disabled={busyId === draft.sessionId} onClick={() => void save(draft)}>
                        Reschedule
                      </Button>
                      {mode === "owner" ? (
                        <Button
                          type="button"
                          size="md"
                          variant="danger"
                          disabled={busyId === draft.sessionId}
                          onClick={() => void remove(draft)}
                        >
                          Delete
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </Card>
  );
}
