import React from 'react';
import { useNotifications } from '../contexts/NotificationContext';
import Toast from './Toast';

export default function ToastContainer() {
  const { notifications, removeNotification } = useNotifications();

  // Only show recent unread notifications as toasts
  const toastNotifications = notifications
    .filter(notification => !notification.read)
    .slice(0, 5); // Limit to 5 toasts max

  return (
    <div
      aria-live="assertive"
      className="fixed inset-0 flex items-end justify-end px-4 py-6 pointer-events-none sm:p-6 z-50"
    >
      <div className="w-full flex flex-col items-end space-y-4 sm:items-end">
        {toastNotifications.map((notification) => (
          <Toast
            key={notification.id}
            notification={notification}
            onClose={removeNotification}
          />
        ))}
      </div>
    </div>
  );
}
