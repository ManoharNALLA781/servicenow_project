import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiFetch, getAuthToken, hasBackendRuntime } from '../services/api';
import type { AppNotification } from '../types';
import { useAuth } from './AuthContext';

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  channelNotice: string;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [channelNotice, setChannelNotice] = useState('Simulated in-app notifications (prototype).');

  const refresh = useCallback(async () => {
    if (!user || !getAuthToken() || !hasBackendRuntime()) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await apiFetch<{ notifications: AppNotification[]; unreadCount: number; channelNotice: string }>('/api/notifications');
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
      if (res.channelNotice) setChannelNotice(res.channelNotice);
    } catch {
      // ignore transient errors
    }
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const markRead = useCallback(async (id: string) => {
    await apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  }, []);

  const markAllRead = useCallback(async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  }, []);

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, channelNotice, refresh, markRead, markAllRead }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    return {
      notifications: [],
      unreadCount: 0,
      channelNotice: 'Simulated in-app notifications',
      refresh: async () => {},
      markRead: async () => {},
      markAllRead: async () => {},
    };
  }
  return ctx;
}
