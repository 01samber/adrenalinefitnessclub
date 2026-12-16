"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { ApiClientError, apiPatch } from "@/lib/api-client";
import { resolveSubscriptionErrorMessage } from "@/lib/subscription-utils";
import type { OwnerPlan, OwnerSubscriptionListItem } from "@/types/api";

interface RenewMembershipModalProps {
  open: boolean;
  subscription: OwnerSubscriptionListItem | null;
  plans: OwnerPlan[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function RenewMembershipModal({
  open,
  subscription,
  plans,
  onClose,
  onSuccess,
}: RenewMembershipModalProps) {
  const [planId, setPlanId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setPlanId(subscription?.renewalPlanId ?? "");
    setError("");
  }, [open, subscription?.id, subscription?.renewalPlanId]);

  if (!open || !subscription) return null;

  async function confirm() {
    if (!subscription) return;
    setLoading(true);
    setError("");
    try {
      await apiPatch(`/api/owner/subscriptions/${subscription.id}/renew`, {
        planId: planId || null,
      });
      onSuccess(
        planId
          ? "When this membership is paid, it renews for one month on the new session count."
          : "When this membership is paid, it renews for one month on the same sessions.",
      );
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : resolveSubscriptionErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="afc-measurement-modal" role="presentation" onClick={loading ? undefined : onClose}>
      <div
        className="afc-measurement-modal__panel"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="afc-measurement-modal__header">
          <p className="afc-measurement-modal__kicker">Last 3 days</p>
          <h2 className="afc-measurement-modal__title">Renew membership</h2>
          <p className="afc-measurement-modal__subtitle">
            This keeps the same membership. A cash payment extends it by one month. It does not create a new subscription.
          </p>
        </header>
        <div className="afc-measurement-modal__body">
          {error ? <p className="mb-3 text-sm text-afc-red">{error}</p> : null}
          <Select
            label="Sessions"
            value={planId}
            options={[
              { value: "", label: `Keep ${subscription.plan?.name ?? "the current sessions"}` },
              ...plans.map((plan) => ({
                value: plan.id,
                label: `${plan.name} · ${plan.sessionsPerWeek} sessions/week`,
              })),
            ]}
            onChange={setPlanId}
            usePlaceholderOption={false}
            disabled={loading}
          />
          <div className="mt-4 flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void confirm()} loading={loading}>
              Save renewal
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
