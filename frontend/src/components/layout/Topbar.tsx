
import { useState } from "react";
import {
  Bell,
  Search,
  CheckCheck,
  Trash2,
  X,
  Loader2,
} from "lucide-react";

import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  type Notification as NotificationItem,
} from "../../services/notificationService";

export default function Topbar() {
  const [isOpen, setIsOpen] = useState(false);

  const queryClient = useQueryClient();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ["unread-notification-count"],
    queryFn: getUnreadNotificationCount,
    refetchInterval: 30000,
  });

  const {
    data: notifications = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["notifications"],
    queryFn: getNotifications,
    enabled: isOpen,
    refetchInterval: isOpen ? 30000 : false,
  });

  const refreshNotifications = () => {
    void queryClient.invalidateQueries({
      queryKey: ["notifications"],
    });

    void queryClient.invalidateQueries({
      queryKey: ["unread-notification-count"],
    });
  };

  const markReadMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: refreshNotifications,
  });

  const markAllReadMutation = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: refreshNotifications,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteNotification,
    onSuccess: refreshNotifications,
  });

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString(undefined, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "quiz":
        return "📝";
      case "flashcard":
        return "🗂️";
      case "study":
        return "📚";
      case "document":
        return "📄";
      case "reminder":
        return "⏰";
      default:
        return "🔔";
    }
  };

  const handleNotificationClick = (
    notification: NotificationItem
  ) => {
    if (!notification.is_read) {
      markReadMutation.mutate(notification.id);
    }
  };

  return (
    <header className="topbar">
      <div>
        <h2>Dashboard</h2>
        <p>Manage your learning activities</p>
      </div>

      <div className="topbar-actions">
        <div className="search-box">
          <Search size={18} />
          <input placeholder="Search anything..." />
        </div>

        <div className="notification-wrapper">
          <button
            type="button"
            className="notification-button"
            aria-label="Notifications"
            aria-expanded={isOpen}
            onClick={() => setIsOpen((previous) => !previous)}
          >
            <Bell size={20} />

            {unreadCount > 0 && (
              <span className="notification-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {isOpen && (
            <div className="notification-dropdown">
              <div className="notification-header">
                <div>
                  <h3>Notifications</h3>
                  <p>{unreadCount} unread notification(s)</p>
                </div>

                <button
                  type="button"
                  className="notification-close"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close notifications"
                >
                  <X size={18} />
                </button>
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  className="mark-all-read"
                  onClick={() => markAllReadMutation.mutate()}
                  disabled={markAllReadMutation.isPending}
                >
                  <CheckCheck size={15} />
                  Mark all as read
                </button>
              )}

              <div className="notification-list">
                {isLoading ? (
                  <div className="notification-message">
                    <Loader2
                      className="notification-spinner"
                      size={22}
                    />
                    <p>Loading notifications...</p>
                  </div>
                ) : isError ? (
                  <div className="notification-message">
                    <p>Unable to load notifications.</p>
                    <button
                      type="button"
                      onClick={() =>
                        void queryClient.invalidateQueries({
                          queryKey: ["notifications"],
                        })
                      }
                    >
                      Try again
                    </button>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="notification-message">
                    <Bell size={28} />
                    <p>No notifications yet.</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <div
                      className={`notification-item ${
                        notification.is_read ? "read" : "unread"
                      }`}
                      key={notification.id}
                    >
                      <button
                        type="button"
                        className="notification-content"
                        onClick={() =>
                          handleNotificationClick(notification)
                        }
                      >
                        <div className="notification-item-icon">
                          {getNotificationIcon(
                            notification.notification_type
                          )}
                        </div>

                        <div className="notification-text">
                          <strong>{notification.title}</strong>
                          <p>{notification.message}</p>
                          <small>
                            {formatDate(notification.created_at)}
                          </small>
                        </div>

                        {!notification.is_read && (
                          <span className="unread-dot" />
                        )}
                      </button>

                      <button
                        type="button"
                        className="notification-delete"
                        aria-label="Delete notification"
                        title="Delete notification"
                        disabled={deleteMutation.isPending}
                        onClick={() =>
                          deleteMutation.mutate(notification.id)
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="notification-footer">
                <span>
                  Showing {notifications.length} notification(s)
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="topbar-avatar">S</div>
      </div>
    </header>
  );
}
