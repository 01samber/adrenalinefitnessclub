import { apiGet } from "@/lib/api-client";
import type {
  OwnerClientListItem,
  OwnerClientsData,
  OwnerSubscriptionListItem,
  OwnerSubscriptionsResponse,
} from "@/types/api";

const PAGE_LIMIT = 100;

export async function loadAllOwnerClients(): Promise<OwnerClientListItem[]> {
  const items: OwnerClientListItem[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const result = await apiGet<OwnerClientsData>(
      `/api/owner/clients?limit=${PAGE_LIMIT}&page=${page}`,
    );
    items.push(...result.items);
    totalPages = Math.max(1, result.pagination.totalPages);
    page += 1;
  }

  return items;
}

export async function loadAllOwnerSubscriptions(): Promise<OwnerSubscriptionListItem[]> {
  const items: OwnerSubscriptionListItem[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const result = await apiGet<OwnerSubscriptionsResponse>(
      `/api/owner/subscriptions?limit=${PAGE_LIMIT}&page=${page}`,
    );
    items.push(...result.items);
    totalPages = Math.max(1, result.pagination.totalPages);
    page += 1;
  }

  return items;
}
