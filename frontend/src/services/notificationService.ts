
import api from "./api";

export interface Notification {
  id: number;
  title: string;
  message: string;
  notification_type:
    | "reminder"
    | "study"
    | "quiz"
    | "flashcard"
    | "document"
    | "system";
  is_read: boolean;
  created_at: string;
}

interface UnreadCountResponse {
  unread_count: number;
}

interface NotificationListResponse {
  results?: Notification[];
}

export const getNotifications = async (): Promise<Notification[]> => {
  const response = await api.get("/notifications/");

  return Array.isArray(response.data)
    ? response.data
    : (response.data as NotificationListResponse).results ?? [];
};

export const getUnreadNotificationCount = async (): Promise<number> => {
  const response = await api.get<UnreadCountResponse>(
    "/notifications/unread-count/"
  );

  return response.data.unread_count;
};

export const markNotificationAsRead = async (
  id: number
): Promise<void> => {
  await api.post(`/notifications/${id}/read/`);
};

export const markAllNotificationsAsRead = async (): Promise<void> => {
  await api.post("/notifications/mark-all-read/");
};

export const deleteNotification = async (
  id: number
): Promise<void> => {
  await api.delete(`/notifications/${id}/`);
};
