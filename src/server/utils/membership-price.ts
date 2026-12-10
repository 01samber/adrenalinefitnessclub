import type { DiscountType } from "@prisma/client";

export interface MembershipDiscountInput {
  discountType: DiscountType;
  value: { toString(): string } | number | string;
  isActive: boolean;
  note?: string | null;
}

export interface MembershipQuote {
  listPrice: string;
  currency: string;
  discount: {
    type: DiscountType;
    value: string;
    amount: string;
    note: string | null;
  } | null;
  price: string;
}

function asNumber(value: { toString(): string } | number | string) {
  const numeric = Number(value.toString());
  return Number.isFinite(numeric) ? numeric : 0;
}

function money(value: number) {
  return value.toFixed(2);
}

export function quoteMembership(
  listPrice: { toString(): string } | number | string,
  currency: string,
  discount: MembershipDiscountInput | null,
): MembershipQuote {
  const list = asNumber(listPrice);
  let discountAmount = 0;
  const active = Boolean(discount?.isActive);

  if (discount && active) {
    const value = asNumber(discount.value);
    discountAmount =
      discount.discountType === "PERCENT" ? (list * value) / 100 : value;
  }

  discountAmount = Math.min(list, Math.max(0, discountAmount));

  return {
    listPrice: money(list),
    currency,
    discount:
      discount && active
        ? {
            type: discount.discountType,
            value: money(asNumber(discount.value)),
            amount: money(discountAmount),
            note: discount.note ?? null,
          }
        : null,
    price: money(list - discountAmount),
  };
}
