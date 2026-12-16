import { NotFoundError, ValidationError } from "@/lib/api-errors";
import prisma from "@/lib/prisma";
import { createAuditLog } from "@/server/services/audit-log.service";

function serialize(row: {
  id: string;
  name: string;
  price: { toString(): string };
  currency: string;
  isActive: boolean;
}) {
  return {
    id: row.id,
    name: row.name,
    price: row.price.toString(),
    currency: row.currency,
    isActive: row.isActive,
  };
}

export async function getPtSessionOffer() {
  const offer = await prisma.ptSessionPrice.findFirst({
    where: { isActive: true },
    orderBy: { updatedAt: "desc" },
  });

  return { offer: offer ? serialize(offer) : null };
}

export async function savePtSessionOffer(
  input: { price: number; currency?: string; name?: string },
  actorUserId: string,
) {
  if (input.price <= 0) {
    throw new ValidationError("Enter a PT session price");
  }

  const existing = await prisma.ptSessionPrice.findFirst({ orderBy: { updatedAt: "desc" } });
  const offer = existing
    ? await prisma.ptSessionPrice.update({
        where: { id: existing.id },
        data: {
          price: input.price,
          currency: (input.currency ?? existing.currency).toUpperCase(),
          name: input.name?.trim() || existing.name,
          isActive: true,
        },
      })
    : await prisma.ptSessionPrice.create({
        data: {
          price: input.price,
          currency: (input.currency ?? "USD").toUpperCase(),
          name: input.name?.trim() || "PT integrated session",
        },
      });

  await createAuditLog({
    actorUserId,
    action: "pt_session.price_saved",
    entityType: "PtSessionPrice",
    entityId: offer.id,
    metadata: { price: input.price, currency: offer.currency },
  });

  return { offer: serialize(offer) };
}

export async function requireActivePtOffer() {
  const { offer } = await getPtSessionOffer();
  if (!offer) {
    throw new NotFoundError("Set the PT integrated session price before adding it to a membership");
  }
  return offer;
}
