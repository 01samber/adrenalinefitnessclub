import { DiscountType, UserRole } from "@prisma/client";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import prisma from "@/lib/prisma";
import { createAuditLog } from "@/server/services/audit-log.service";
import { toSafeOwnerPlan } from "@/server/services/plan.service";
import { quoteMembership } from "@/server/utils/membership-price";

export async function listOwnerPlans() {
  const plans = await prisma.plan.findMany({
    orderBy: [{ isActive: "desc" }, { sessionsPerWeek: "asc" }],
  });

  return { items: plans.map(toSafeOwnerPlan) };
}

export async function updatePlanPrice(
  planId: string,
  input: { monthlyPrice: number; currency?: string },
  actorUserId: string,
) {
  const existing = await prisma.plan.findUnique({ where: { id: planId } });

  if (!existing) {
    throw new NotFoundError("Plan not found");
  }

  const plan = await prisma.plan.update({
    where: { id: planId },
    data: {
      monthlyPrice: input.monthlyPrice,
      ...(input.currency ? { currency: input.currency.toUpperCase() } : {}),
    },
  });

  await createAuditLog({
    actorUserId,
    action: "plan.price_updated",
    entityType: "Plan",
    entityId: plan.id,
    metadata: { monthlyPrice: input.monthlyPrice, currency: plan.currency },
  });

  return toSafeOwnerPlan(plan);
}

async function requireClient(clientId: string) {
  const client = await prisma.user.findFirst({
    where: { id: clientId, role: UserRole.CLIENT },
    select: { id: true, fullName: true },
  });

  if (!client) {
    throw new NotFoundError("Client not found");
  }

  return client;
}

export async function getClientDiscount(clientId: string) {
  await requireClient(clientId);
  const discount = await prisma.clientDiscount.findUnique({ where: { clientId } });

  return {
    discount: discount
      ? {
          id: discount.id,
          clientId: discount.clientId,
          discountType: discount.discountType,
          value: discount.value.toString(),
          note: discount.note,
          isActive: discount.isActive,
        }
      : null,
  };
}

export async function setClientDiscount(
  clientId: string,
  input: { discountType: DiscountType; value: number; note?: string },
  actorUserId: string,
) {
  await requireClient(clientId);

  if (input.discountType === DiscountType.PERCENT && input.value > 100) {
    throw new ValidationError("A percent discount cannot be more than 100");
  }

  const discount = await prisma.clientDiscount.upsert({
    where: { clientId },
    create: {
      clientId,
      discountType: input.discountType,
      value: input.value,
      note: input.note ?? null,
      isActive: true,
    },
    update: {
      discountType: input.discountType,
      value: input.value,
      note: input.note ?? null,
      isActive: true,
    },
  });

  await createAuditLog({
    actorUserId,
    action: "client.discount_set",
    entityType: "ClientDiscount",
    entityId: discount.id,
    metadata: { clientId, discountType: input.discountType, value: input.value },
  });

  return getClientDiscount(clientId);
}

export async function clearClientDiscount(clientId: string, actorUserId: string) {
  await requireClient(clientId);
  const existing = await prisma.clientDiscount.findUnique({ where: { clientId } });

  if (existing) {
    await prisma.clientDiscount.delete({ where: { clientId } });
    await createAuditLog({
      actorUserId,
      action: "client.discount_cleared",
      entityType: "ClientDiscount",
      entityId: existing.id,
      metadata: { clientId },
    });
  }

  return { discount: null };
}

export async function membershipQuoteForClient(clientId: string) {
  const [subscription, discount] = await Promise.all([
    prisma.subscription.findFirst({
      where: { clientId, status: "ACTIVE" },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.clientDiscount.findUnique({ where: { clientId } }),
  ]);

  if (!subscription) {
    return null;
  }

  if (!subscription.plan && subscription.includesPtSession) {
    const ptOffer = await prisma.ptSessionPrice.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: "desc" },
    });
    if (!ptOffer) return null;
    const quote = quoteMembership(ptOffer.price, ptOffer.currency, discount);
    return {
      planName: ptOffer.name,
      sessionsPerWeek: 0,
      ...quote,
      includesPtSession: true,
      ptName: ptOffer.name,
      ptPrice: ptOffer.price.toString(),
    };
  }

  if (!subscription.plan) {
    return null;
  }

  const quote = quoteMembership(subscription.plan.monthlyPrice, subscription.plan.currency, discount);

  return {
    planName: subscription.plan.name,
    sessionsPerWeek: subscription.plan.sessionsPerWeek,
    ...quote,
    includesPtSession: false,
    ptName: null,
    ptPrice: null,
  };
}
