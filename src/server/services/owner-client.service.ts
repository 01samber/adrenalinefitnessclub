import {
  ClientStatus,
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
  UserStatus,
  type Plan,
  type Prisma,
} from "@prisma/client";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/api-errors";
import { hashPassword } from "@/lib/password";
import { dayLabel, timeLabel } from "@/lib/weekly-schedule";
import {
  FIRST_LOGIN_PASSWORD,
  issueClientVerificationEmail,
} from "@/server/services/client-access.service";
import {
  notifyUnpaidAccess,
  openUnpaidSignupWindow,
} from "@/server/services/membership.service";
import { createPayment } from "@/server/services/payment.service";
import prisma from "@/lib/prisma";
import { clearCurrentUserCache } from "@/server/auth/get-current-user";
import { clearScheduleBoardCache } from "@/server/services/schedule.service";
import { createTtlCache } from "@/lib/ttl-cache";

const clientListCache = createTtlCache<Awaited<ReturnType<typeof loadClients>>>(8_000);
import {
  toSafeSubscriptionWithPlan,
  type SafeSubscriptionWithPlan,
} from "@/server/services/plan.service";
import {
  firstRowPerClientId,
  toSafeListActiveSubscription,
  toSafeListMeasurement,
  toSafeListPayment,
} from "@/server/utils/owner-client-list.mapper";
import type {
  ClientListQuery,
  CreateClientInput,
  UpdateClientInput,
} from "@/server/validations/client.validation";
import { parsePagination, paginate } from "@/server/utils/pagination";
import { addDays, toDateOnly } from "@/server/utils/dates";
import { toSafeUser } from "@/server/utils/safe-user";

function mapUserStatusToClientStatus(status: UserStatus): ClientStatus {
  switch (status) {
    case UserStatus.FROZEN:
      return ClientStatus.FROZEN;
    case UserStatus.DELETED:
      return ClientStatus.DELETED;
    case UserStatus.SUSPENDED:
      return ClientStatus.INACTIVE;
    default:
      return ClientStatus.ACTIVE;
  }
}

async function getClientUserOrThrow(clientId: string) {
  const user = await prisma.user.findFirst({
    where: { id: clientId, role: UserRole.CLIENT },
    include: { clientProfile: true },
  });

  if (!user?.clientProfile) {
    throw new NotFoundError("Client not found");
  }

  return user;
}

async function getActivePlanOrThrow(
  planId: string,
  tx: Prisma.TransactionClient,
): Promise<Plan> {
  const plan = await tx.plan.findUnique({ where: { id: planId } });

  if (!plan) {
    throw new NotFoundError("Plan not found");
  }

  if (!plan.isActive) {
    throw new ValidationError("Plan is not active");
  }

  return plan;
}

async function loadClientListSummaries(clientIds: string[]) {
  if (clientIds.length === 0) {
    return {
      activeSubscriptions: new Map<string, ReturnType<typeof toSafeListActiveSubscription>>(),
      latestPayments: new Map<string, ReturnType<typeof toSafeListPayment>>(),
      latestMeasurements: new Map<string, ReturnType<typeof toSafeListMeasurement>>(),
    };
  }

  const [subscriptions, payments, measurements] = await Promise.all([
    prisma.subscription.findMany({
      where: {
        clientId: { in: clientIds },
        status: SubscriptionStatus.ACTIVE,
      },
      include: { plan: true },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.payment.findMany({
      where: { clientId: { in: clientIds } },
      orderBy: [
        { paymentDate: { sort: "desc", nulls: "last" } },
        { dueDate: "desc" },
        { createdAt: "desc" },
      ],
    }),
    prisma.bodyMeasurement.findMany({
      where: { clientId: { in: clientIds } },
      orderBy: [{ measuredAt: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const activeSubscriptions = new Map(
    [...firstRowPerClientId(subscriptions).entries()].flatMap(([clientId, sub]) => {
      const safe = toSafeListActiveSubscription(sub);
      return safe ? [[clientId, safe] as const] : [];
    }),
  );

  const latestPayments = new Map(
    [...firstRowPerClientId(payments).entries()].map(([clientId, payment]) => [
      clientId,
      toSafeListPayment(payment),
    ]),
  );

  const latestMeasurements = new Map(
    [...firstRowPerClientId(measurements).entries()].map(
      ([clientId, measurement]) => [
        clientId,
        toSafeListMeasurement(measurement),
      ],
    ),
  );

  return { activeSubscriptions, latestPayments, latestMeasurements };
}

export async function listClients(query: ClientListQuery) {
  return clientListCache.getOrLoad(JSON.stringify(query), () => loadClients(query));
}

async function loadClients(query: ClientListQuery) {
  const { page, limit, skip } = parsePagination(query);

  const where = {
    role: UserRole.CLIENT,
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { fullName: { contains: query.search, mode: "insensitive" as const } },
            { email: { contains: query.search, mode: "insensitive" as const } },
            { phoneNumber: { contains: query.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: { clientProfile: { include: { assignedPlan: true } } },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  const clientIds = users.map((user) => user.id);
  const { activeSubscriptions, latestPayments, latestMeasurements } =
    await loadClientListSummaries(clientIds);

  const items = users.map((user) => ({
    user: toSafeUser(user),
    profile: user.clientProfile,
    assignedPlan: user.clientProfile?.assignedPlan ?? null,
    activeSubscription: activeSubscriptions.get(user.id) ?? null,
    latestPayment: latestPayments.get(user.id) ?? null,
    latestMeasurement: latestMeasurements.get(user.id) ?? null,
  }));

  return paginate(items, page, limit, total);
}

export async function getClientById(clientId: string) {
  const user = await getClientUserOrThrow(clientId);

  const [subscriptions, payments, measurements, bookings, weeklySessions, progressNotes] =
    await Promise.all([
      prisma.subscription.findMany({
        where: { clientId },
        include: { plan: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payment.findMany({
        where: { clientId },
        orderBy: { dueDate: "desc" },
        take: 20,
      }),
      prisma.bodyMeasurement.findMany({
        where: { clientId },
        orderBy: { measuredAt: "desc" },
        take: 20,
      }),
      prisma.booking.findMany({
        where: { clientId },
        orderBy: { startTime: "desc" },
        take: 20,
      }),
      prisma.weeklySession.findMany({
        where: { clientId },
        orderBy: [{ dayOfWeek: "asc" }, { startMinutes: "asc" }],
      }),
      prisma.progressNote.findMany({
        where: { clientId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

  return {
    user: toSafeUser(user),
    profile: user.clientProfile,
    subscriptions,
    payments,
    measurements,
    bookings,
    weeklySessions: weeklySessions.map((session) => ({
      id: session.id,
      dayOfWeek: session.dayOfWeek,
      startMinutes: session.startMinutes,
      durationMinutes: session.durationMinutes,
      day: dayLabel(session.dayOfWeek),
      time: timeLabel(session.startMinutes),
    })),
    progressNotes,
  };
}

export async function createClient(input: CreateClientInput, actorUserId: string) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (existing) {
    throw new ConflictError("Email already in use");
  }

  const passwordHash = await hashPassword(FIRST_LOGIN_PASSWORD);
  const startDate = toDateOnly(input.joinDate);

  const result = await prisma.$transaction(async (tx) => {
    const selectedPlan = input.assignedPlanId
      ? await getActivePlanOrThrow(input.assignedPlanId, tx)
      : null;
    const sessions = input.sessions ?? [];

    if (selectedPlan && sessions.length !== selectedPlan.sessionsPerWeek) {
      throw new ValidationError(
        `This membership includes ${selectedPlan.sessionsPerWeek} sessions per week. Choose that many days and times.`,
      );
    }

    const slotKeys = new Set(sessions.map((session) => `${session.dayOfWeek}:${session.startMinutes}`));
    if (slotKeys.size !== sessions.length) {
      throw new ValidationError("Each training time must be different.");
    }

    const user = await tx.user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        phoneNumber: input.phoneNumber,
        passwordHash,
        role: UserRole.CLIENT,
        status: UserStatus.ACTIVE,
        mustChangePassword: true,
        emailVerifiedAt: null,
      },
    });

    const profile = await tx.clientProfile.create({
      data: {
        userId: user.id,
        dateOfBirth: toDateOnly(input.dateOfBirth),
        gender: input.gender,
        heightCm: input.heightCm,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
        fitnessGoal: input.fitnessGoal,
        medicalNotes: input.medicalNotes || null,
        injuries: input.injuries || null,
        activityLevel: input.activityLevel,
        joinDate: startDate,
        coachNotes: input.coachNotes || null,
        assignedPlanId: selectedPlan?.id ?? null,
        status: ClientStatus.ACTIVE,
      },
      include: { assignedPlan: true },
    });

    let subscription: SafeSubscriptionWithPlan | null = null;

    if (selectedPlan) {
      const createdSubscription = await tx.subscription.create({
        data: {
          clientId: user.id,
          planId: selectedPlan.id,
          startDate,
          nextBillingDate: addDays(startDate, 30),
          status: SubscriptionStatus.ACTIVE,
          autoRenew: true,
        },
        include: { plan: true },
      });

      subscription = toSafeSubscriptionWithPlan(createdSubscription);

      await tx.auditLog.create({
        data: {
          actorUserId,
          action: "subscription.created",
          entityType: "Subscription",
          entityId: createdSubscription.id,
          metadata: {
            clientId: user.id,
            planId: selectedPlan.id,
            source: "client.onboarding",
          },
        },
      });
    }

    if (sessions.length > 0) {
      await tx.weeklySession.createMany({
        data: sessions.map((session) => ({
          clientId: user.id,
          dayOfWeek: session.dayOfWeek,
          startMinutes: session.startMinutes,
          durationMinutes: 60,
        })),
      });
    }

    await tx.auditLog.create({
      data: {
        actorUserId,
        action: "client.created",
        entityType: "User",
        entityId: user.id,
        metadata: {
          email: user.email,
          assignedPlanId: selectedPlan?.id ?? null,
          paid: input.paid,
        },
      },
    });

    return {
      user,
      profile,
      subscription,
      planPrice: selectedPlan ? Number(selectedPlan.monthlyPrice) : null,
      planCurrency: selectedPlan?.currency ?? "USD",
    };
  });

  if (input.paid && result.subscription && result.planPrice && result.planPrice > 0) {
    await createPayment(
      {
        clientId: result.user.id,
        subscriptionId: result.subscription.id,
        amount: result.planPrice,
        currency: result.planCurrency,
        paymentDate: new Date().toISOString(),
        dueDate: input.joinDate,
        status: PaymentStatus.PAID,
        notes: "Paid when the athlete joined",
      },
      actorUserId,
    );
  } else if (result.subscription) {
    await openUnpaidSignupWindow(result.subscription.id);
    if (result.planPrice && result.planPrice > 0) {
      await prisma.payment.create({
        data: {
          clientId: result.user.id,
          subscriptionId: result.subscription.id,
          amount: result.planPrice,
          currency: result.planCurrency,
          dueDate: addDays(startDate, 2),
          status: PaymentStatus.UNPAID,
          paymentMethod: PaymentMethod.CASH,
          notes: "Due within the first 3 days",
        },
      });
    }
  } else if (!input.paid) {
    const graceEnd = addDays(startDate, 2);
    await prisma.clientProfile.update({
      where: { userId: result.user.id },
      data: { unpaidAccessUntil: graceEnd },
    });
    await notifyUnpaidAccess(result.user.id, graceEnd);
  }

  let emailSent = false;
  let emailMessage: string | null = null;
  try {
    const delivery = await issueClientVerificationEmail(result.user);
    emailSent = delivery.sent;
    emailMessage = delivery.reason;
  } catch (error) {
    console.error("[email] verification send failed", error);
    emailMessage = "The verification email could not be sent. Send it again from the athlete profile.";
  }

  return {
    client: toSafeUser(result.user),
    profile: result.profile,
    subscription: result.subscription,
    emailSent,
    emailMessage,
  };
}

export async function updateClient(
  clientId: string,
  input: UpdateClientInput,
  actorUserId: string,
) {
  await getClientUserOrThrow(clientId);

  const userData: Record<string, unknown> = {};
  const profileData: Record<string, unknown> = {};

  if (input.fullName !== undefined) userData.fullName = input.fullName;
  if (input.phoneNumber !== undefined) userData.phoneNumber = input.phoneNumber;
  if (input.dateOfBirth !== undefined) {
    profileData.dateOfBirth = toDateOnly(input.dateOfBirth);
  }
  if (input.gender !== undefined) profileData.gender = input.gender;
  if (input.heightCm !== undefined) profileData.heightCm = input.heightCm;
  if (input.emergencyContactName !== undefined) {
    profileData.emergencyContactName = input.emergencyContactName;
  }
  if (input.emergencyContactPhone !== undefined) {
    profileData.emergencyContactPhone = input.emergencyContactPhone;
  }
  if (input.fitnessGoal !== undefined) profileData.fitnessGoal = input.fitnessGoal;
  if (input.activityLevel !== undefined) {
    profileData.activityLevel = input.activityLevel;
  }
  if (input.medicalNotes !== undefined) profileData.medicalNotes = input.medicalNotes;
  if (input.injuries !== undefined) profileData.injuries = input.injuries;
  if (input.assignedPlanId !== undefined) {
    profileData.assignedPlanId = input.assignedPlanId;
  }
  if (input.joinDate !== undefined) profileData.joinDate = toDateOnly(input.joinDate);
  if (input.coachNotes !== undefined) profileData.coachNotes = input.coachNotes;

  const updated = await prisma.$transaction(async (tx) => {
    if (Object.keys(userData).length > 0) {
      await tx.user.update({ where: { id: clientId }, data: userData });
    }

    const profile = await tx.clientProfile.update({
      where: { userId: clientId },
      data: profileData,
      include: { assignedPlan: true },
    });

    const user = await tx.user.findUniqueOrThrow({ where: { id: clientId } });

    await tx.auditLog.create({
      data: {
        actorUserId,
        action: "client.updated",
        entityType: "User",
        entityId: clientId,
        metadata: input,
      },
    });

    return { user, profile };
  });

  return {
    user: toSafeUser(updated.user),
    profile: updated.profile,
  };
}

async function setClientStatus(
  clientId: string,
  userStatus: UserStatus,
  actorUserId: string,
  action: string,
) {
  await getClientUserOrThrow(clientId);

  const clientProfileStatus = mapUserStatusToClientStatus(userStatus);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: clientId },
      data: { status: userStatus },
    });

    const profile = await tx.clientProfile.update({
      where: { userId: clientId },
      data: { status: clientProfileStatus },
      include: { assignedPlan: true },
    });

    await tx.auditLog.create({
      data: {
        actorUserId,
        action,
        entityType: "User",
        entityId: clientId,
      },
    });

    return { user, profile };
  });

  clearCurrentUserCache(clientId);
  clearScheduleBoardCache();

  return {
    user: toSafeUser(result.user),
    profile: result.profile,
  };
}

export async function freezeClient(clientId: string, actorUserId: string) {
  return setClientStatus(clientId, UserStatus.FROZEN, actorUserId, "client.frozen");
}

export async function reactivateClient(clientId: string, actorUserId: string) {
  return setClientStatus(
    clientId,
    UserStatus.ACTIVE,
    actorUserId,
    "client.reactivated",
  );
}

export async function deleteClient(clientId: string, actorUserId: string) {
  const client = await getClientUserOrThrow(clientId);

  if (client.role !== UserRole.CLIENT) {
    throw new ValidationError("Only an athlete can be deleted.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.auditLog.deleteMany({ where: { actorUserId: clientId } });
    await tx.user.delete({ where: { id: clientId } });
    await tx.auditLog.create({
      data: {
        actorUserId,
        action: "client.deleted",
        entityType: "User",
        entityId: clientId,
        metadata: { fullName: client.fullName },
      },
    });
  });

  clearCurrentUserCache(clientId);
  clearScheduleBoardCache();

  return { id: clientId, deleted: true as const };
}
