import type { Priority, RequestStatus } from '../types';

export const PriorityBadge = ({ priority }: { priority: Priority }) => (
  <span className={`badge p-${priority.toLowerCase()}`}>{priority}</span>
);
export const StatusBadge = ({ status }: { status: RequestStatus }) => (
  <span className={`badge s-${status.toLowerCase().replace(' ', '-')}`}>{status}</span>
);
