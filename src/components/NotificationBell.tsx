import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { IconBell, IconCheck } from './Icons';

function timeAgo(iso: string) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const m = Math.floor(diffSec / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function NotificationBell() {
  const { user } = useAuth();
  const { notifications, unreadCount, channelNotice, markRead, markAllRead, refresh } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  if (!user) return null;

  const openNotification = async (id: string, requestId?: string) => {
    await markRead(id);
    setOpen(false);
    if (!requestId) return;
    if (user.role === 'student') navigate(`/requests?req=${encodeURIComponent(requestId)}`);
    else if (user.role === 'staff') navigate(`/staff?req=${encodeURIComponent(requestId)}`);
    else navigate(`/admin?req=${encodeURIComponent(requestId)}`);
  };

  return (
    <div className="notif-wrap" ref={ref}>
      <button
        type="button"
        className="surface-icon-btn notif-btn"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void refresh();
        }}
      >
        <IconBell />
        {unreadCount > 0 && <span className="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-popover" role="dialog" aria-label="Notifications">
          <div className="notif-head">
            <div>
              <strong>Notifications</strong>
              <span className="notif-sub">In-App Simulated</span>
            </div>
            {unreadCount > 0 && (
              <button type="button" className="text-btn" onClick={() => void markAllRead()}>
                <IconCheck /> Mark all read
              </button>
            )}
          </div>

          <div className="notif-list">
            {notifications.length === 0 ? (
              <div className="notif-empty">No notifications yet.</div>
            ) : (
              notifications.slice(0, 20).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`notif-item${n.read ? '' : ' unread'}`}
                  onClick={() => void openNotification(n.id, n.requestId)}
                >
                  <div className="notif-item-top">
                    <span className="notif-title">{n.title}</span>
                    <time title={new Date(n.createdAt).toLocaleString()}>{timeAgo(n.createdAt)}</time>
                  </div>
                  <p>{n.message}</p>
                  {n.requestId && <span className="notif-req-id">{n.requestId}</span>}
                </button>
              ))
            )}
          </div>
          <div className="notif-foot">{channelNotice}</div>
        </div>
      )}
    </div>
  );
}
