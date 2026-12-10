import type { AppNotification, NotificationType } from '../src/types';
import type { DatabaseSchema } from './seed';

export function pushNotification(
  db: DatabaseSchema,
  input: {
    recipientUserId: string;
    requestId?: string;
    departmentId?: string;
    type: NotificationType;
    title: string;
    message: string;
    createdAt?: string;
  },
): AppNotification {
  const n: AppNotification = {
    id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    recipientUserId: input.recipientUserId,
    requestId: input.requestId,
    departmentId: input.departmentId,
    type: input.type,
    title: input.title,
    message: input.message,
    createdAt: input.createdAt ?? new Date().toISOString(),
    read: false,
    channel: 'in-app-simulated',
  };
  db.notifications.unshift(n);
  return n;
}

export function notifyDepartmentStaff(
  db: DatabaseSchema,
  departmentId: string,
  input: {
    requestId: string;
    type: NotificationType;
    title: string;
    message: string;
    createdAt?: string;
  },
) {
  const recipients = db.users.filter((u) => u.role === 'staff' && u.departmentId === departmentId);
  for (const staff of recipients) {
    pushNotification(db, {
      recipientUserId: staff.id,
      departmentId,
      ...input,
    });
  }
}

export function notifyAdmins(
  db: DatabaseSchema,
  input: {
    requestId?: string;
    departmentId?: string;
    type: NotificationType;
    title: string;
    message: string;
    createdAt?: string;
  },
) {
  const admins = db.users.filter((u) => u.role === 'admin');
  for (const admin of admins) {
    pushNotification(db, {
      recipientUserId: admin.id,
      ...input,
    });
  }
}
