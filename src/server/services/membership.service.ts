import {
  NotificationType,
  ReminderChannel,
  ReminderStatus,
  SubscriptionStatus,
  UserRole,
  UserStatus,
} from "@prisma/client";
import { MEMBERSHIP_PAYMENT_MESSAGE } from "@/lib/login-errors";
import prisma from "@/lib/prisma";
import {
  addCalendarMonths,
  addDays,
  asUtcDateOnly,
  gymToday,
} from "@/server/utils/dates";
import { createNotification } from "@/server/services/notification.service";

const MEMBERSHIP_REMINDER_DAYS = 3;

/** Last three days before the end date, including the end date itself. */
export function isMembershipRenewalWindow(endDate: Date | null, today = gymToday()): boolean {
  if (!endDate) return false;
  const end = asUtcDateOnly(endDate);
  const opens = addDays(end, -MEMBERSHIP_REMINDER_DAYS);
  const day = asUtcDateOnly(today);
  return day.getTime() >= opens.getTime() && day.getTime() <= end.getTime();
}

export { MEMBERSHIP_PAYMENT_MESSAGE };

export function formatMembershipDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(asUtcDateOnly(date));
}

/**
 * One cash payment buys one calendar month.
 * When a membership already has an end date, the next month starts on that day.
 * If that month would already be over, the paid month starts on the payment day
 * so the athlete actually regains access.
 */
export function nextMembershipEndDate(
  currentEnd: Date | null,
  paidOn: Date,
  today: Date,
): Date {
  const paidDate = asUtcDateOnly(paidOn);
  const todayDate = asUtcDateOnly(today);

  if (!currentEnd) {
    return addCalendarMonths(paidDate, 1);
  }

  const end = asUtcDateOnly(currentEnd);
  const extended = addCalendarMonths(end, 1);

  if (extended.getTime() >= todayDate.getTime()) {
    return extended;
  }

  return addCalendarMonths(paidDate, 1);
}

function membershipReminderMessage(endDate: Date): string {
  return `Your membership ends on ${formatMembershipDate(endDate)}. Please pay your membership in cash before that date to keep access to the platform and the gym.`;
}

async function findRenewableSubscription(
  clientId: string,
  subscriptionId: string | null,
) {
  if (subscriptionId) {
    const linked = await prisma.subscription.findFirst({
      where: {
        id: subscriptionId,
        clientId,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRED] },
      },
    });

    if (linked) {
      return linked;
    }
  }

  return prisma.subscription.findFirst({
    where: {
      clientId,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRED] },
    },
    orderBy: [{ updatedAt: "desc" }],
  });
}

export async function applyCashMembershipRenewal(input: {
  clientId: string;
  subscriptionId: string | null;
  paidOn: Date;
}) {
  const subscription = await findRenewableSubscription(
    input.clientId,
    input.subscriptionId,
  );

  if (!subscription) {
    return null;
  }

  const today = gymToday();
  const newEnd = nextMembershipEndDate(subscription.endDate, input.paidOn, today);
  const reminderDate = addDays(asUtcDateOnly(newEnd), -MEMBERSHIP_REMINDER_DAYS);

  await prisma.$transaction([
    prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        endDate: newEnd,
        nextBillingDate: newEnd,
        status: SubscriptionStatus.ACTIVE,
        autoRenew: false,
        planId: subscription.renewalPlanId ?? subscription.planId,
        renewalPlanId: null,
      },
    }),
    prisma.paymentReminder.updateMany({
      where: {
        subscriptionId: subscription.id,
        status: { in: [ReminderStatus.PENDING, ReminderStatus.SENT] },
      },
      data: { status: ReminderStatus.DISMISSED },
    }),
    prisma.paymentReminder.create({
      data: {
        clientId: input.clientId,
        subscriptionId: subscription.id,
        reminderDate,
        status: ReminderStatus.PENDING,
        channel: ReminderChannel.APP,
      },
    }),
    prisma.clientProfile.updateMany({
      where: { userId: input.clientId },
      data: { unpaidAccessUntil: null },
    }),
  ]);

  return { subscriptionId: subscription.id, endDate: newEnd, reminderDate };
}

/** First three days for an athlete who has not paid yet. */
export async function openUnpaidSignupWindow(subscriptionId: string) {
  const subscription = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
  });
  if (!subscription) return;

  const start = asUtcDateOnly(subscription.startDate);
  const end = addDays(start, 2);
  await prisma.subscription.update({
    where: { id: subscriptionId },
    data: {
      endDate: end,
      nextBillingDate: end,
      autoRenew: false,
    },
  });
  await prisma.clientProfile.updateMany({
    where: { userId: subscription.clientId },
    data: { unpaidAccessUntil: end },
  });
  await sendDueReminder(subscription, addDays(end, -MEMBERSHIP_REMINDER_DAYS), end);
}

export async function notifyUnpaidAccess(clientId: string, endDate: Date) {
  await createNotification({
    userId: clientId,
    title: "Membership payment due",
    message: membershipReminderMessage(endDate),
    type: NotificationType.PAYMENT,
  });
}

async function unpaidGraceExpired(clientId: string) {
  const profile = await prisma.clientProfile.findUnique({
    where: { userId: clientId },
    select: { unpaidAccessUntil: true },
  });
  if (!profile?.unpaidAccessUntil) return false;
  return gymToday().getTime() > asUtcDateOnly(profile.unpaidAccessUntil).getTime();
}

async function sendDueReminder(
  subscription: { id: string; clientId: string },
  reminderDate: Date,
  endDate: Date,
) {
  const existing = await prisma.paymentReminder.findFirst({
    where: {
      subscriptionId: subscription.id,
      reminderDate,
      channel: ReminderChannel.APP,
    },
    orderBy: { createdAt: "desc" },
  });

  if (
    existing &&
    (existing.status === ReminderStatus.SENT ||
      existing.status === ReminderStatus.DISMISSED)
  ) {
    return;
  }

  if (existing) {
    await prisma.paymentReminder.update({
      where: { id: existing.id },
      data: { status: ReminderStatus.SENT },
    });
  } else {
    await prisma.paymentReminder.create({
      data: {
        clientId: subscription.clientId,
        subscriptionId: subscription.id,
        reminderDate,
        status: ReminderStatus.SENT,
        channel: ReminderChannel.APP,
      },
    });
  }

  await createNotification({
    userId: subscription.clientId,
    title: "Membership payment due",
    message: membershipReminderMessage(endDate),
    type: NotificationType.PAYMENT,
  });
}

function latestEndDate(
  subscriptions: { endDate: Date | null; status: SubscriptionStatus }[],
): Date | null {
  let latest: Date | null = null;

  for (const subscription of subscriptions) {
    if (!subscription.endDate) {
      continue;
    }

    const end = asUtcDateOnly(subscription.endDate);
    if (!latest || end.getTime() > latest.getTime()) {
      latest = end;
    }
  }

  return latest;
}

const MEMBERSHIP_ACCESS_CACHE_MS = 8_000;
const membershipAccessCache = new Map<string, { at: number; blocked: boolean }>();
const membershipAccessInFlight = new Map<string, Promise<{ blocked: boolean }>>();

export async function syncClientMembershipCached(clientId: string): Promise<{
  blocked: boolean;
}> {
  const cached = membershipAccessCache.get(clientId);
  if (cached && Date.now() - cached.at < MEMBERSHIP_ACCESS_CACHE_MS) {
    return { blocked: cached.blocked };
  }

  const pending = membershipAccessInFlight.get(clientId);
  if (pending) {
    return pending;
  }

  const request = syncClientMembership(clientId)
    .then((access) => {
      membershipAccessCache.set(clientId, { at: Date.now(), blocked: access.blocked });
      return access;
    })
    .finally(() => {
      membershipAccessInFlight.delete(clientId);
    });

  membershipAccessInFlight.set(clientId, request);
  return request;
}

export async function syncClientMembership(clientId: string): Promise<{
  blocked: boolean;
}> {
  const user = await prisma.user.findUnique({
    where: { id: clientId },
    select: { role: true, status: true },
  });

  if (!user || user.role !== UserRole.CLIENT || user.status !== UserStatus.ACTIVE) {
    return { blocked: false };
  }

  const subscriptions = await prisma.subscription.findMany({
    where: {
      clientId,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRED] },
    },
  });

  if (subscriptions.length === 0) {
    return { blocked: await unpaidGraceExpired(clientId) };
  }

  const today = gymToday();
  const hasOpenEndedMembership = subscriptions.some(
    (subscription) =>
      subscription.status === SubscriptionStatus.ACTIVE && !subscription.endDate,
  );

  for (const subscription of subscriptions) {
    if (!subscription.endDate || subscription.status !== SubscriptionStatus.ACTIVE) {
      continue;
    }

    const end = asUtcDateOnly(subscription.endDate);
    const reminderDate = addDays(end, -MEMBERSHIP_REMINDER_DAYS);

    if (today.getTime() >= reminderDate.getTime() && today.getTime() <= end.getTime()) {
      await sendDueReminder(subscription, reminderDate, end);
    }

    if (today.getTime() > end.getTime()) {
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { status: SubscriptionStatus.EXPIRED },
      });
      subscription.status = SubscriptionStatus.EXPIRED;
    }
  }

  if (hasOpenEndedMembership) {
    return { blocked: false };
  }

  const stillCovered = subscriptions.some((subscription) => {
    if (subscription.status !== SubscriptionStatus.ACTIVE || !subscription.endDate) {
      return false;
    }
    return asUtcDateOnly(subscription.endDate).getTime() >= today.getTime();
  });
  if (!stillCovered && (await unpaidGraceExpired(clientId))) {
    return { blocked: true };
  }

  const latest = latestEndDate(subscriptions);

  if (!latest) {
    return { blocked: false };
  }

  return { blocked: today.getTime() > latest.getTime() };
}

const MEMBERSHIP_SYNC_CHUNK = 8;
const MEMBERSHIP_SYNC_COOLDOWN_MS = 15_000;
let lastMembershipSyncAt = 0;
let membershipSyncInFlight: Promise<void> | null = null;

export async function syncDueMemberships() {
  const now = Date.now();
  if (membershipSyncInFlight) {
    await membershipSyncInFlight;
    return;
  }
  if (now - lastMembershipSyncAt < MEMBERSHIP_SYNC_COOLDOWN_MS) {
    return;
  }

  membershipSyncInFlight = (async () => {
    const today = gymToday();
    const reminderEnd = addDays(today, MEMBERSHIP_REMINDER_DAYS);

    await prisma.subscription.updateMany({
      where: {
        status: SubscriptionStatus.ACTIVE,
        endDate: { lt: today },
        client: { role: UserRole.CLIENT, status: UserStatus.ACTIVE },
      },
      data: { status: SubscriptionStatus.EXPIRED },
    });

    const dueReminders = await prisma.subscription.findMany({
      where: {
        status: SubscriptionStatus.ACTIVE,
        endDate: { gte: today, lte: reminderEnd },
        client: { role: UserRole.CLIENT, status: UserStatus.ACTIVE },
      },
      select: { id: true, clientId: true, endDate: true },
    });

    for (let index = 0; index < dueReminders.length; index += MEMBERSHIP_SYNC_CHUNK) {
      const chunk = dueReminders.slice(index, index + MEMBERSHIP_SYNC_CHUNK);
      await Promise.all(
        chunk.map((subscription) => {
          if (!subscription.endDate) return Promise.resolve();
          const end = asUtcDateOnly(subscription.endDate);
          return sendDueReminder(subscription, addDays(end, -MEMBERSHIP_REMINDER_DAYS), end);
        }),
      );
    }

    lastMembershipSyncAt = Date.now();
  })();

  try {
    await membershipSyncInFlight;
  } finally {
    membershipSyncInFlight = null;
  }
}
