"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ApiClientError, apiGet, apiPost } from "@/lib/api-client";
import {
  CREATE_PAYMENT_STATUS_OPTIONS,
  defaultDueDateForMonth,
  formatMonthLabel,
  requiresReceivedMethod,
  resolvePaymentErrorMessage,
  toIsoDateTimeFromDateInput,
  todayDateInputValue,
} from "@/lib/payment-utils";
import type {
  CreatePaymentResponse,
  MonthSelection,
  OwnerClientListItem,
  OwnerSubscriptionListItem,
  OwnerSubscriptionsResponse,
  PaymentStatus,
} from "@/types/api";

interface CreatePaymentModalProps {
  open: boolean;
  clients: OwnerClientListItem[];
  selectedMonth: MonthSelection;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

interface FormState {
  clientId: string;
  subscriptionId: string;
  amount: string;
  currency: string;
  dueDate: string;
  status: PaymentStatus;
  paymentDate: string;
  notes: string;
}

function createInitialFormState(selectedMonth: MonthSelection): FormState {
  return {
    clientId: "",
    subscriptionId: "",
    amount: "",
    currency: "USD",
    dueDate: defaultDueDateForMonth(selectedMonth),
    status: "UNPAID",
    paymentDate: todayDateInputValue(),
    notes: "",
  };
}

export function CreatePaymentModal({
  open,
  clients,
  selectedMonth,
  onClose,
  onSuccess,
}: CreatePaymentModalProps) {
  const [values, setValues] = useState<FormState>(() =>
    createInitialFormState(selectedMonth),
  );
  const [subscriptions, setSubscriptions] = useState<OwnerSubscriptionListItem[]>([]);
  const [subscriptionsLoading, setSubscriptionsLoading] = useState(false);
  const [clientDiscount, setClientDiscount] = useState<{
    discountType: "PERCENT" | "FIXED";
    value: string;
    isActive: boolean;
  } | null>(null);
  const [ptOffer, setPtOffer] = useState<{ price: string; currency: string; name: string } | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [loading, setLoading] = useState(false);

  const showReceivedFields = requiresReceivedMethod(values.status);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, loading, onClose]);

  useEffect(() => {
    if (!open || !values.clientId) {
      return;
    }

    let cancelled = false;

    async function fetchSubscriptions() {
      setSubscriptionsLoading(true);
      try {
        const [result, discountResult, ptResult] = await Promise.all([
          apiGet<OwnerSubscriptionsResponse>(
            `/api/owner/subscriptions?clientId=${values.clientId}&limit=20`,
          ),
          apiGet<{ discount: { discountType: "PERCENT" | "FIXED"; value: string; isActive: boolean } | null }>(
            `/api/owner/clients/${values.clientId}/discount`,
          ),
          apiGet<{ offer: { price: string; currency: string; name: string } | null }>("/api/owner/pt-session"),
        ]);
        if (!cancelled) {
          setSubscriptions(result.items);
          setClientDiscount(discountResult.discount);
          setPtOffer(ptResult.offer);
        }
      } catch {
        if (!cancelled) {
          setSubscriptions([]);
        }
      } finally {
        if (!cancelled) {
          setSubscriptionsLoading(false);
        }
      }
    }

    void fetchSubscriptions();

    return () => {
      cancelled = true;
    };
  }, [open, values.clientId]);

  const clientOptions = useMemo(
    () =>
      clients.map((client) => ({
        value: client.user.id,
        label: client.user.fullName,
        helper: client.user.email,
      })),
    [clients],
  );

  const subscriptionOptions = useMemo(
    () => [
      { value: "", label: "No subscription link" },
      ...subscriptions.map((subscription) => ({
        value: subscription.id,
        label: subscription.plan?.name ?? (subscription.includesPtSession ? "PT integrated session" : "No plan assigned"),
        helper: subscription.inRenewalWindow
          ? "Paying renews this membership for one more month"
          : subscription.plan
            ? `${subscription.status} · ${subscription.plan.sessionsPerWeek} sessions/week`
            : subscription.status,
      })),
    ],
    [subscriptions],
  );

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    if (key === "clientId") {
      setSubscriptions([]);
    }

    setValues((current) => {
      const next = { ...current, [key]: value };

      if (key === "clientId") {
        next.subscriptionId = "";
        next.amount = "";
        next.currency = "USD";
      }

      if (key === "subscriptionId" && value) {
        const subscription = subscriptions.find((item) => item.id === value);
        const pricedPlan = subscription?.renewalPlan ?? subscription?.plan;
        const ptOnly = Boolean(subscription?.includesPtSession && !subscription.plan);
        if (pricedPlan || (ptOnly && ptOffer)) {
          const list = pricedPlan ? Number(pricedPlan.monthlyPrice) : Number(ptOffer?.price);
          let discountAmount = 0;
          if (clientDiscount?.isActive) {
            const discountValue = Number(clientDiscount.value);
            discountAmount =
              clientDiscount.discountType === "PERCENT" ? (list * discountValue) / 100 : discountValue;
          }
          discountAmount = Math.min(list, Math.max(0, discountAmount));
          next.amount = (list - discountAmount).toFixed(2);
          next.currency = pricedPlan?.currency ?? ptOffer?.currency ?? "USD";
        }
      }

      if (key === "status") {
        const status = value as PaymentStatus;
        if (!requiresReceivedMethod(status)) {
          next.paymentDate = "";
        } else if (!next.paymentDate) {
          next.paymentDate = todayDateInputValue();
        }
      }

      return next;
    });
    setSubmitError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError("");

    const amount = Number(values.amount);
    if (!values.clientId) {
      setSubmitError("Select an athlete for this payment.");
      return;
    }
    if (!values.dueDate) {
      setSubmitError("Due date is required.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setSubmitError("Enter a valid payment amount.");
      return;
    }
    if (values.currency.trim().length !== 3) {
      setSubmitError("Currency must be a 3-letter code.");
      return;
    }
    setLoading(true);

    try {
      const payload: Record<string, unknown> = {
        clientId: values.clientId,
        subscriptionId: values.subscriptionId || null,
        amount,
        currency: values.currency.trim().toUpperCase(),
        dueDate: values.dueDate,
        status: values.status,
        notes: values.notes.trim() || undefined,
      };

      payload.paymentMethod = "CASH";

      if (showReceivedFields) {
        payload.paymentDate = values.paymentDate
          ? toIsoDateTimeFromDateInput(values.paymentDate)
          : new Date().toISOString();
      }

      await apiPost<CreatePaymentResponse>("/api/owner/payments", payload);
      onSuccess(
        values.status === "PAID"
          ? "Cash payment recorded. Membership now runs one calendar month from the day it was due to end."
          : "Cash payment recorded.",
      );
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setSubmitError(error.message);
      } else {
        setSubmitError(resolvePaymentErrorMessage(error));
      }
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  const selectedClient = clients.find((client) => client.user.id === values.clientId);

  return (
    <div
      className="afc-measurement-modal"
      role="presentation"
      onClick={loading ? undefined : onClose}
    >
      <div
        className="afc-measurement-modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-payment-title"
        aria-describedby="create-payment-subtitle"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="afc-measurement-modal__accent" aria-hidden />

        <header className="afc-measurement-modal__header">
          <p className="afc-measurement-modal__kicker">Monthly billing</p>
          <h2 id="create-payment-title" className="afc-measurement-modal__title">
            Create Payment
          </h2>
          <p id="create-payment-subtitle" className="afc-measurement-modal__subtitle">
            Record a monthly payment for {formatMonthLabel(selectedMonth)}.
          </p>
          {selectedClient ? (
            <p className="afc-measurement-modal__client">{selectedClient.user.fullName}</p>
          ) : null}
        </header>

        {submitError ? (
          <div className="afc-measurement-modal__error" role="alert">
            {submitError}
          </div>
        ) : null}

        <form className="afc-measurement-modal__form" onSubmit={handleSubmit} noValidate>
          <div className="afc-measurement-modal__body afc-modal-scroll">
            <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Athlete"
              value={values.clientId}
              options={clientOptions}
              onChange={(value) => updateField("clientId", value)}
              placeholder="Select athlete"
              required
              disabled={loading}
            />
            <Select
              label="Subscription"
              value={values.subscriptionId}
              options={subscriptionOptions}
              onChange={(value) => updateField("subscriptionId", value)}
              placeholder={subscriptionsLoading ? "Loading subscriptions…" : "Optional"}
              disabled={loading || !values.clientId || subscriptionsLoading}
              usePlaceholderOption={false}
              hint="Choosing a membership fills the amount. A paid payment in the last 3 days renews that same membership instead of creating a new one."
            />
            <Input
              label="Amount"
              type="number"
              min="0"
              step="0.01"
              value={values.amount}
              onChange={(event) => updateField("amount", event.target.value)}
              required
              disabled={loading}
            />
            <Input
              label="Currency"
              value={values.currency}
              onChange={(event) => updateField("currency", event.target.value.toUpperCase())}
              maxLength={3}
              required
              disabled={loading}
            />
            <Input
              label="Due date"
              type="date"
              value={values.dueDate}
              onChange={(event) => updateField("dueDate", event.target.value)}
              required
              disabled={loading}
              hint={`Billing month: ${formatMonthLabel(selectedMonth)}`}
            />
            <Select
              label="Status"
              value={values.status}
              options={CREATE_PAYMENT_STATUS_OPTIONS}
              onChange={(value) => updateField("status", value as PaymentStatus)}
              disabled={loading}
              usePlaceholderOption={false}
            />
              {showReceivedFields ? (
                <Input
                  label="Paid date"
                  type="date"
                  value={values.paymentDate}
                  onChange={(event) => updateField("paymentDate", event.target.value)}
                  required
                  disabled={loading}
                />
              ) : null}
            </div>

            <p className="afc-payment-method-helper">
              {showReceivedFields
                ? "Cash only. Marking this paid extends the membership by one calendar month from the day it currently ends."
                : "Cash only. The membership month starts when this payment is marked paid."}
            </p>

            <div className="mt-4">
              <label
                htmlFor="payment-notes"
                className="mb-2 block text-sm font-medium text-afc-light-grey"
              >
                Notes
              </label>
              <textarea
                id="payment-notes"
                value={values.notes}
                onChange={(event) => updateField("notes", event.target.value)}
                disabled={loading}
                rows={3}
                maxLength={1000}
                className="w-full rounded-lg border border-afc-border-grey bg-afc-black/50 px-4 py-3 text-base text-afc-white placeholder:text-afc-soft-grey/50 transition-all focus:border-afc-gold focus:bg-afc-charcoal focus:outline-none focus:ring-2 focus:ring-afc-gold/25"
                placeholder="Optional payment notes"
              />
            </div>
          </div>

          <div className="afc-measurement-modal__actions">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" loading={loading}>
              {loading ? "Creating payment..." : "Create payment"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
