import { timingSafeEqual } from "crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { ingestTerraDaily } from "@/server/services/wearable.service";

function secretsMatch(provided: string, expected: string) {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);

  if (left.length !== right.length) {
    return false;
  }

  return timingSafeEqual(left, right);
}

function numberFrom(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

export async function POST(request: NextRequest) {
  try {
    const expected = process.env.TERRA_WEBHOOK_SECRET;

    if (!expected) {
      return NextResponse.json(
        { success: false, error: "Watch sync is not configured" },
        { status: 503 },
      );
    }

    const provided = request.headers.get("x-afc-wearable-secret") ?? "";

    if (!secretsMatch(provided, expected)) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const user = (body.user ?? {}) as Record<string, unknown>;
    const first = Array.isArray(body.data) ? (body.data[0] as Record<string, unknown> | undefined) : undefined;
    const metadata = (first?.metadata ?? {}) as Record<string, unknown>;
    const distance = (first?.distance_data ?? {}) as Record<string, unknown>;
    const calories = (first?.calories_data ?? {}) as Record<string, unknown>;
    const heart = ((first?.heart_rate_data ?? {}) as Record<string, unknown>).summary as
      | Record<string, unknown>
      | undefined;
    const sleep = ((first?.sleep_durations_data ?? {}) as Record<string, unknown>).asleep as
      | Record<string, unknown>
      | undefined;
    const sleepSeconds = numberFrom(sleep?.duration_asleep_state_seconds);

    const data = await ingestTerraDaily({
      clientId: String(body.clientId ?? user.reference_id ?? ""),
      providerName: String(body.provider ?? user.provider ?? "MANUAL"),
      recordedAt:
        typeof body.recordedAt === "string"
          ? body.recordedAt
          : typeof metadata.start_time === "string"
            ? metadata.start_time
            : undefined,
      steps: numberFrom(body.steps ?? distance.steps),
      heartRateBpm: numberFrom(body.heartRateBpm ?? heart?.avg_hr_bpm),
      calories: numberFrom(body.calories ?? calories.total_burned_calories),
      sleepHours: numberFrom(body.sleepHours) ?? (sleepSeconds != null ? sleepSeconds / 3600 : undefined),
    });

    return successResponse(data, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
