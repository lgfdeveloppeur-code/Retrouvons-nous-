export interface AppNotificationItem {
  id: string;
  targetUid: string;
  roomCode: string;
  title: string;
  body: string;
  kind: 'answer' | 'reveal' | 'pause' | 'join' | 'board_game' | 'video';
  read: boolean;
  createdAtMs: number;
}

export async function fetchNotifications(uid: string): Promise<{
  notifications: AppNotificationItem[];
  unreadCount: number;
}> {
  if (!uid) return { notifications: [], unreadCount: 0 };
  try {
    const res = await fetch(`/api/notifications?uid=${encodeURIComponent(uid)}`);
    if (!res.ok) return { notifications: [], unreadCount: 0 };
    const data = await res.json();
    return {
      notifications: Array.isArray(data.notifications) ? data.notifications : [],
      unreadCount: Number(data.unreadCount) || 0,
    };
  } catch {
    return { notifications: [], unreadCount: 0 };
  }
}

export async function markAllNotificationsRead(uid: string): Promise<void> {
  if (!uid) return;
  try {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid }),
    });
  } catch {
    // ignore offline error
  }
}

export function triggerBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
  } catch {
    // ignore restricted iframe contexts
  }
}
