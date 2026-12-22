import { createHmac, timingSafeEqual } from "crypto";
import { WearableProvider } from "@prisma/client";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import {
  connectWatch,
  disconnectTerraUser,
  ingestTerraDaily,
  providerFromTerraName,
} from "@/server/services/wearable.service";

const TERRA_AUTH_URL = "https://access.tryterra.co/api/v2/auth/authenticateUser";

function numberFrom(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export function terraCredentials() {
  const devId = process.env.TERRA_DEV_ID?.trim() ?? "";
  const apiKey = process.env.TERRA_API_KEY?.trim() ?? "";

  if (!devId || !apiKey) {
    throw new ValidationError(
      "Automatic watch sync is not configured yet. Add the Terra developer ID and API key.",
    );
  }

  return { devId, apiKey };
}

export function verifyTerraSignature(rawBody: string, header: string, secret: string) {
  let timestamp = "";
  const signatures: string[] = [];

  for (const part of header.split(",")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === "t") timestamp = value;
    if (key === "v1" && value) signatures.push(value);
  }

  if (!timestamp || signatures.length === 0) {
    return false;
  }

  const timestampValue = Number(timestamp);
  if (!Number.isFinite(timestampValue)) {
    return false;
  }
  const timestampMs = timestampValue > 1e12 ? timestampValue : timestampValue * 1000;
  if (Math.abs(Date.now() - timestampMs) > 5 * 60 * 1000) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected);

  return signatures.some((signature) => {
    const received = Buffer.from(signature);
    return received.length === expectedBuffer.length && timingSafeEqual(received, expectedBuffer);
  });
}

export async function createGripConnectionLink(clientId: string, provider: WearableProvider) {
  if (provider !== WearableProvider.APPLE_HEALTH && provider !== WearableProvider.HEALTH_CONNECT) {
    throw new ValidationError("Choose an Apple Watch or a Samsung Galaxy Watch");
  }

  const { devId, apiKey } = terraCredentials();
  const base = (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "");
  const resource = provider === WearableProvider.APPLE_HEALTH ? "APPLE" : "SAMSUNG";
  const response = await fetch(`${TERRA_AUTH_URL}?resource=${resource}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "dev-id": devId,
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      sdk_app: "grip",
      reference_id: clientId,
      auth_success_redirect_url: `${base}/client/progress?watch=connected`,
      auth_failure_redirect_url: `${base}/client/progress?watch=failed`,
    }),
  });

  const payload = asRecord(await response.json().catch(() => ({})));

  if (!response.ok || typeof payload.auth_url !== "string") {
    throw new ValidationError("The watch connection could not start. Check the Terra keys and try again.");
  }

  return { url: payload.auth_url };
}

export async function handleTerraEvent(body: Record<string, unknown>) {
  const type = String(body.type ?? "");
  const user = asRecord(body.user);
  const clientId = String(user.reference_id ?? body.reference_id ?? "");
  const providerName = String(user.provider ?? body.provider ?? "");
  const terraUserId = typeof user.user_id === "string" ? user.user_id : undefined;

  if (type === "deauth" || type === "user_deauth") {
    if (terraUserId) await disconnectTerraUser(terraUserId);
    return { type };
  }

  if (type === "auth") {
    const provider = providerFromTerraName(providerName);
    if (!clientId || provider === WearableProvider.MANUAL) return { type, ignored: true };
    try {
      await connectWatch(
        clientId,
        provider,
        provider === WearableProvider.APPLE_HEALTH ? "Apple Watch" : "Samsung Galaxy Watch",
        terraUserId,
      );
    } catch (error) {
      if (!(error instanceof NotFoundError)) throw error;
    }
    return { type };
  }

  if (type !== "daily" && type !== "sleep" && type !== "activity" && type !== "body") {
    return { type, ignored: true };
  }

  if (!clientId) return { type, ignored: true };

  const items = Array.isArray(body.data) ? body.data : [];
  let saved = 0;

  for (const item of items) {
    const record = asRecord(item);
    const metadata = asRecord(record.metadata);
    const distance = asRecord(record.distance_data);
    const calories = asRecord(record.calories_data);
    const heartSummary = asRecord(asRecord(record.heart_rate_data).summary);
    const sleep = asRecord(asRecord(record.sleep_durations_data).asleep);
    const sleepSeconds = numberFrom(sleep.duration_asleep_state_seconds);

    try {
      const result = await ingestTerraDaily({
        clientId,
        providerName,
        terraUserId,
        recordedAt: typeof metadata.start_time === "string" ? metadata.start_time : undefined,
        steps: numberFrom(distance.steps),
        heartRateBpm: numberFrom(heartSummary.avg_hr_bpm),
        calories: numberFrom(calories.total_burned_calories),
        sleepHours: sleepSeconds != null ? sleepSeconds / 3600 : undefined,
      });
      saved += result.metrics.length;
    } catch (error) {
      if (!(error instanceof NotFoundError) && !(error instanceof ValidationError)) throw error;
    }
  }

  return { type, saved };
}
