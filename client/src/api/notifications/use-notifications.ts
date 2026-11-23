import useSWR from "swr";
import { getFetcher, patchFetcher } from "@/api/global-fetcher";

export type AppNotification = {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
};

export function useNotifications() {
  return useSWR<AppNotification[]>("/api/notifications?limit=50", getFetcher, {
    refreshInterval: 60000,
  });
}

export function markNotificationRead(id: string) {
  return patchFetcher(`/api/notifications/${id}/read`, {});
}

export function markAllNotificationsRead() {
  return patchFetcher("/api/notifications/read-all", {});
}
