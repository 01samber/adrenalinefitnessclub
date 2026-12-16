import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataRow, EmptyState } from "@/components/ui/DataRow";
import {
  formatClientCurrency,
  formatClientDate,
  subscriptionStatusVariant,
} from "@/lib/client-utils";
import type { ClientSubscription, MembershipQuote } from "@/types/api";

interface SubscriptionSummaryCardProps {
  subscription: ClientSubscription | null;
  assignedPlanName?: string | null;
  membershipQuote?: MembershipQuote | null;
}

export function SubscriptionSummaryCard({
  subscription,
  assignedPlanName,
  membershipQuote,
}: SubscriptionSummaryCardProps) {
  const plan = subscription?.plan;

  return (
    <Card
      accent="green"
      title="Membership status"
      subtitle="Your active training plan"
      headerAction={
        subscription ? (
          <Badge variant={subscriptionStatusVariant(subscription.status)}>
            {subscription.status}
          </Badge>
        ) : (
          <Badge variant="outline">None</Badge>
        )
      }
      hover
    >
      {subscription && plan ? (
        <>
          <div className="mb-4 rounded-xl border border-afc-green/25 bg-afc-green/5 px-4 py-3">
            <p className="text-xs uppercase tracking-wider text-afc-soft-grey">
              Next billing date
            </p>
            <p className="mt-1 text-lg font-bold text-afc-green">
              {formatClientDate(subscription.nextBillingDate)}
            </p>
          </div>
          <DataRow label="Plan" value={plan.name ?? assignedPlanName ?? "—"} />
          <DataRow
            label="Sessions / week"
            value={String(plan.sessionsPerWeek)}
          />
          <DataRow
            label="Monthly price"
            value={formatClientCurrency(
              membershipQuote?.listPrice ?? plan.monthlyPrice,
              membershipQuote?.currency ?? plan.currency,
            )}
          />
          {membershipQuote?.discount ? (
            <DataRow
              label="Your discount"
              value={
                membershipQuote.discount.type === "PERCENT"
                  ? `${Number(membershipQuote.discount.value)}%`
                  : formatClientCurrency(
                      membershipQuote.discount.amount,
                      membershipQuote.currency,
                    )
              }
            />
          ) : null}
          {membershipQuote?.ptPrice ? (
            <DataRow
              label={membershipQuote.ptName ?? "PT integrated session"}
              value={formatClientCurrency(membershipQuote.ptPrice, membershipQuote.currency)}
            />
          ) : null}
          {membershipQuote?.discount || membershipQuote?.ptPrice ? (
            <DataRow
              label="Your price"
              value={formatClientCurrency(membershipQuote.price, membershipQuote.currency)}
            />
          ) : null}
          <DataRow label="Start date" value={formatClientDate(subscription.startDate)} />
          <DataRow label="End date" value={formatClientDate(subscription.endDate)} />
          <DataRow
            label="Auto-renew"
            value={subscription.autoRenew ? "Yes" : "No"}
          />
        </>
      ) : (
        <EmptyState message="No active subscription on file." />
      )}
    </Card>
  );
}
