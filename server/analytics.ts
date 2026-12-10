import { departments } from '../src/data/departments';
import { PRIORITIES, REQUEST_STATUSES, type AdminAnalytics, type TimelineEvent } from '../src/types';
import { getEffectiveDepartmentId } from './auth';
import type { DatabaseSchema } from './seed';

export function computeAdminAnalytics(db: DatabaseSchema): AdminAnalytics {
  const requests = db.requests;
  const totalRequests = requests.length;
  const openRequests = requests.filter((r) => r.status !== 'Resolved' && r.status !== 'Closed').length;
  const resolvedRequests = requests.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length;
  const urgentRequests = requests.filter((r) => r.triage.priority === 'Urgent').length;
  const overdueRequests = requests.filter((r) => Boolean(r.isOverdue)).length;
  const escalatedRequests = requests.filter((r) => r.status === 'Escalated' || (r.escalationLevel ?? 0) > 0).length;

  const responseMins: number[] = [];
  const resolutionMins: number[] = [];
  for (const r of requests) {
    const created = new Date(r.createdAt).getTime();
    if (r.acknowledgedAt) {
      responseMins.push(Math.max(0, (new Date(r.acknowledgedAt).getTime() - created) / 60_000));
    }
    if (r.resolvedAt) {
      resolutionMins.push(Math.max(0, (new Date(r.resolvedAt).getTime() - created) / 60_000));
    }
  }
  const avg = (arr: number[]) => (arr.length ? Math.round((arr.reduce((s, n) => s + n, 0) / arr.length) * 10) / 10 : null);

  const byDepartment = departments
    .map((d) => {
      const dr = requests.filter((r) => getEffectiveDepartmentId(r) === d.id);
      return {
        departmentId: d.id,
        departmentName: d.name,
        total: dr.length,
        open: dr.filter((r) => r.status !== 'Resolved' && r.status !== 'Closed').length,
        overdue: dr.filter((r) => Boolean(r.isOverdue)).length,
        resolved: dr.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length,
      };
    })
    .sort((a, b) => b.total - a.total || a.departmentName.localeCompare(b.departmentName));

  const byPriority = PRIORITIES.map((priority) => ({
    priority,
    count: requests.filter((r) => r.triage.priority === priority).length,
  }));

  const catMap = new Map<string, number>();
  for (const r of requests) {
    catMap.set(r.triage.category, (catMap.get(r.triage.category) ?? 0) + 1);
  }
  const byCategory = Array.from(catMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const dayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const dailyTrend: Array<{ label: string; created: number; resolved: number }> = [];
  const today = new Date();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const dayStr = d.toISOString().slice(0, 10);
    dailyTrend.push({
      label: dayFmt.format(d),
      created: requests.filter((r) => r.createdAt.slice(0, 10) === dayStr).length,
      resolved: requests.filter((r) => r.resolvedAt?.slice(0, 10) === dayStr).length,
    });
  }

  const byStatus = REQUEST_STATUSES.map((status) => ({
    status,
    count: requests.filter((r) => r.status === status).length,
  }));

  const staffUsers = db.users.filter((u) => u.role === 'staff');
  const staffWorkload = staffUsers.map((u) => {
    const deptReqs = requests.filter((r) => getEffectiveDepartmentId(r) === u.departmentId);
    const open = deptReqs.filter((r) => r.status !== 'Resolved' && r.status !== 'Closed');
    return {
      staffId: u.id,
      staffName: u.name,
      departmentId: u.departmentId || '',
      departmentName: departments.find((d) => d.id === u.departmentId)?.name || 'Unassigned',
      assignedOpen: open.length,
      urgentOpen: open.filter((r) => r.triage.priority === 'Urgent' || r.triage.priority === 'High').length,
      overdue: open.filter((r) => Boolean(r.isOverdue)).length,
      resolved: deptReqs.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length,
    };
  });

  const allEvents: Array<{ requestId: string; category: string; departmentId: string; event: TimelineEvent }> = [];
  for (const r of requests) {
    for (const ev of r.timeline) {
      allEvents.push({
        requestId: r.id,
        category: r.triage.category,
        departmentId: getEffectiveDepartmentId(r),
        event: ev,
      });
    }
  }
  allEvents.sort((a, b) => new Date(b.event.at).getTime() - new Date(a.event.at).getTime());

  return {
    totalRequests,
    openRequests,
    resolvedRequests,
    urgentRequests,
    overdueRequests,
    escalatedRequests,
    avgResponseMinutes: avg(responseMins),
    avgResolutionMinutes: avg(resolutionMins),
    byDepartment,
    byCategory,
    dailyTrend,
    byPriority,
    byStatus,
    staffWorkload,
    recentActivity: allEvents.slice(0, 15),
  };
}
