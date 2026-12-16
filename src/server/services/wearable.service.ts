import {
  WearableConnectionStatus,
  WearableMetricType,
  WearableProvider,
  UserRole,
} from "@prisma/client";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import prisma from "@/lib/prisma";
import { createAuditLog } from "@/server/services/audit-log.service";

export const WATCH_CHOICES = [
  {
    provider: WearableProvider.APPLE_HEALTH,
    label: "Apple Watch",
    detail:
      "Opens Terra Grip on the iPhone. After Apple Health is allowed once, steps, heart rate, calories, and sleep sync on their own.",
  },
  {
    provider: WearableProvider.HEALTH_CONNECT,
    label: "Samsung Galaxy Watch",
    detail:
      "Opens Terra Grip on the Android phone. After Samsung Health is allowed once, the same daily totals sync on their own.",
  },
] as const;

const WATCH_PROVIDERS = new Set<WearableProvider>([
  WearableProvider.APPLE_HEALTH,
  WearableProvider.HEALTH_CONNECT,
]);

function serializeMetric(metric: {
  id: string;
  metricType: WearableMetricType;
  value: { toString(): string };
  unit: string;
  recordedAt: Date;
  source: WearableProvider;
}) {
  return {
    id: metric.id,
    metricType: metric.metricType,
    value: metric.value.toString(),
    unit: metric.unit,
    recordedAt: metric.recordedAt.toISOString(),
    source: metric.source,
  };
}

function serializeConnection(connection: {
  id: string;
  provider: WearableProvider;
  deviceLabel: string | null;
  status: WearableConnectionStatus;
  connectedAt: Date | null;
  lastSyncAt: Date | null;
}) {
  const choice = WATCH_CHOICES.find((item) => item.provider === connection.provider);

  return {
    id: connection.id,
    provider: connection.provider,
    label: choice?.label ?? connection.provider,
    deviceLabel: connection.deviceLabel,
    status: connection.status,
    connectedAt: connection.connectedAt?.toISOString() ?? null,
    lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
  };
}

async function requireClient(clientId: string) {
  const client = await prisma.user.findFirst({
    where: { id: clientId, role: UserRole.CLIENT },
    select: { id: true },
  });

  if (!client) {
    throw new NotFoundError("Client not found");
  }
}

export async function listClientWearables(clientId: string) {
  await requireClient(clientId);
  const [connections, metrics] = await Promise.all([
    prisma.wearableConnection.findMany({
      where: { clientId },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.wearableMetric.findMany({
      where: { clientId },
      orderBy: { recordedAt: "desc" },
      take: 40,
    }),
  ]);

  return {
    choices: WATCH_CHOICES,
    connections: connections.map(serializeConnection),
    metrics: metrics.map(serializeMetric),
  };
}

export async function connectWatch(
  clientId: string,
  provider: WearableProvider,
  deviceLabel?: string,
  externalUserId?: string,
) {
  if (!WATCH_PROVIDERS.has(provider)) {
    throw new ValidationError("Choose an Apple Watch or a Samsung Galaxy Watch");
  }

  await requireClient(clientId);

  const existing = await prisma.wearableConnection.findFirst({
    where: { clientId, provider },
  });

  const connection = existing
    ? await prisma.wearableConnection.update({
        where: { id: existing.id },
        data: {
          status: WearableConnectionStatus.CONNECTED,
          deviceLabel: deviceLabel?.trim() || existing.deviceLabel,
          externalUserId: externalUserId || existing.externalUserId,
          connectedAt: existing.connectedAt ?? new Date(),
          disconnectedAt: null,
        },
      })
    : await prisma.wearableConnection.create({
        data: {
          clientId,
          provider,
          deviceLabel: deviceLabel?.trim() || null,
          externalUserId: externalUserId || null,
          status: WearableConnectionStatus.CONNECTED,
          connectedAt: new Date(),
        },
      });

  return serializeConnection(connection);
}

export async function disconnectWatch(clientId: string, connectionId: string) {
  const connection = await prisma.wearableConnection.findFirst({
    where: { id: connectionId, clientId },
  });

  if (!connection) {
    throw new NotFoundError("Watch connection not found");
  }

  const updated = await prisma.wearableConnection.update({
    where: { id: connection.id },
    data: {
      status: WearableConnectionStatus.DISCONNECTED,
      disconnectedAt: new Date(),
    },
  });

  return serializeConnection(updated);
}

export interface WatchReadingInput {
  recordedAt?: string;
  steps?: number;
  heartRateBpm?: number;
  calories?: number;
  sleepHours?: number;
  source?: WearableProvider;
  replaceDay?: boolean;
}

export async function recordWatchReading(
  clientId: string,
  input: WatchReadingInput,
  actorUserId: string,
) {
  await requireClient(clientId);

  const readings: { metricType: WearableMetricType; value: number; unit: string }[] = [];

  if (input.steps != null) readings.push({ metricType: WearableMetricType.STEPS, value: input.steps, unit: "steps" });
  if (input.heartRateBpm != null) {
    readings.push({ metricType: WearableMetricType.HEART_RATE, value: input.heartRateBpm, unit: "bpm" });
  }
  if (input.calories != null) {
    readings.push({ metricType: WearableMetricType.CALORIES, value: input.calories, unit: "kcal" });
  }
  if (input.sleepHours != null) {
    readings.push({ metricType: WearableMetricType.SLEEP, value: input.sleepHours, unit: "hours" });
  }

  if (readings.length === 0) {
    throw new ValidationError("Enter at least one watch reading");
  }

  const source = input.source ?? WearableProvider.MANUAL;
  const recordedAt = input.recordedAt ? new Date(input.recordedAt) : new Date();
  const connection =
    source === WearableProvider.MANUAL
      ? null
      : await prisma.wearableConnection.findFirst({
          where: {
            clientId,
            provider: source,
            status: WearableConnectionStatus.CONNECTED,
          },
        });

  if (source !== WearableProvider.MANUAL && !connection) {
    throw new ValidationError("Add the watch before saving its daily totals");
  }

  const metrics = await prisma.$transaction(async (tx) => {
    const created = [];

    for (const reading of readings) {
      if (input.replaceDay) {
        const dayStart = new Date(
          Date.UTC(recordedAt.getUTCFullYear(), recordedAt.getUTCMonth(), recordedAt.getUTCDate()),
        );
        const dayEnd = new Date(dayStart);
        dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);
        await tx.wearableMetric.deleteMany({
          where: {
            clientId,
            source,
            metricType: reading.metricType,
            recordedAt: { gte: dayStart, lt: dayEnd },
          },
        });
      }

      created.push(
        await tx.wearableMetric.create({
          data: {
            clientId,
            wearableConnectionId: connection?.id ?? null,
            metricType: reading.metricType,
            value: reading.value,
            unit: reading.unit,
            recordedAt,
            source,
          },
        }),
      );
    }

    if (connection) {
      await tx.wearableConnection.update({
        where: { id: connection.id },
        data: { lastSyncAt: recordedAt },
      });
    }

    return created;
  });

  await createAuditLog({
    actorUserId,
    action: "wearable.reading_recorded",
    entityType: "WearableMetric",
    entityId: metrics[0]?.id,
    metadata: { clientId, source, count: metrics.length },
  });

  return { metrics: metrics.map(serializeMetric) };
}

export function providerFromTerraName(provider: string): WearableProvider {
  const name = provider.toUpperCase();
  if (name.includes("APPLE")) return WearableProvider.APPLE_HEALTH;
  if (name.includes("SAMSUNG") || name.includes("HEALTH_CONNECT")) {
    return WearableProvider.HEALTH_CONNECT;
  }
  return WearableProvider.MANUAL;
}

export async function ingestTerraDaily(input: {
  clientId: string;
  providerName: string;
  recordedAt?: string;
  steps?: number;
  heartRateBpm?: number;
  calories?: number;
  sleepHours?: number;
  terraUserId?: string;
}) {
  const provider = providerFromTerraName(input.providerName);

  if (provider !== WearableProvider.MANUAL) {
    await connectWatch(
      input.clientId,
      provider,
      provider === WearableProvider.APPLE_HEALTH ? "Apple Watch" : "Samsung Galaxy Watch",
      input.terraUserId,
    );
  }

  return recordWatchReading(
    input.clientId,
    {
      recordedAt: input.recordedAt,
      steps: input.steps,
      heartRateBpm: input.heartRateBpm,
      calories: input.calories,
      sleepHours: input.sleepHours,
      source: provider === WearableProvider.MANUAL ? WearableProvider.MANUAL : provider,
      replaceDay: true,
    },
    input.clientId,
  );
}

export async function disconnectTerraUser(terraUserId: string) {
  const connection = await prisma.wearableConnection.findFirst({
    where: { externalUserId: terraUserId },
  });

  if (!connection) {
    return null;
  }

  return disconnectWatch(connection.clientId, connection.id);
}
