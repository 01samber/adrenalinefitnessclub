"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api-client";
import { formatRemaining } from "@/lib/gym-clock";

const REFRESH_MS = 15000;

interface NextAppointment {
  status: "now" | "upcoming";
  startsAt: string;
  endsAt: string;
  dayLabel: string;
  timeLabel: string;
  count: number;
  athletes?: { id: string; fullName: string }[];
}

interface NextAppointmentResponse {
  now: string;
  nextAppointment: NextAppointment | null;
}

function remainingMs(appointment: NextAppointment, now: number) {
  const target = appointment.status === "now" ? appointment.endsAt : appointment.startsAt;
  return Math.max(0, new Date(target).getTime() - now);
}

function athleteLine(appointment: NextAppointment, mode: "owner" | "client") {
  if (mode === "client") {
    return appointment.status === "now" ? "Your session is on now" : "Your next training time";
  }
  const names = appointment.athletes?.map((athlete) => athlete.fullName) ?? [];
  if (names.length === 0) {
    return appointment.count === 1 ? "1 athlete" : `${appointment.count} athletes`;
  }
  if (names.length <= 2) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

export function NextAppointmentBar({ mode }: { mode: "owner" | "client" }) {
  const [payload, setPayload] = useState<NextAppointmentResponse | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    const path = mode === "owner" ? "/api/owner/schedule/next" : "/api/client/schedule/next";

    async function load() {
      try {
        const result = await apiGet<NextAppointmentResponse>(path);
        if (!cancelled) {
          setPayload(result);
          setLoaded(true);
        }
      } catch {
        if (!cancelled) {
          setPayload(null);
          setLoaded(true);
        }
      }
    }

    void load();
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [mode]);

  const appointment = payload?.nextAppointment ?? null;
  const left = appointment ? remainingMs(appointment, now) : 0;

  return (
    <div className="afc-next-appointment" role="status" aria-live="polite">
      <div className="afc-next-appointment__copy">
        <p className="afc-next-appointment__kicker">
          {appointment?.status === "now" ? "Happening now" : "Next appointment"}
        </p>
        <p className="afc-next-appointment__when">
          {!loaded
            ? "Checking the next appointment…"
            : appointment
              ? `${appointment.dayLabel} ${appointment.timeLabel}`
              : "No upcoming appointment"}
        </p>
        {appointment ? (
          <p className="afc-next-appointment__who">{athleteLine(appointment, mode)}</p>
        ) : null}
      </div>
      <p className="afc-next-appointment__left">
        {appointment ? formatRemaining(left) : "—"}
      </p>
    </div>
  );
}
