import { buildings as defaultBuildings } from '../../data/campus';
import { departments, getDepartment } from '../../data/departments';
import { classifyText } from '../triage/engine';
import { formatDistance, formatDuration } from '../navigation/format';
import type { AgentActionPayload, SupportRequest, TriageResult, UserAccount } from '../../types';
import type { Building } from '../../types/campus';
import { campusTools } from './tools';

export interface AgentContext {
  user: UserAccount | null;
  buildings?: Building[];
  selectedBuildingId?: string | null;
  defaultStartBuildingId?: string;
}

export interface AgentTurnResult {
  reply: string;
  toolsUsed: string[];
  triage?: TriageResult;
  actionCard?: AgentActionPayload;
  clarifyingContext?: string;
}

const LOCATION_PHRASES = [
  'where is', 'located', 'location', 'how do i reach', 'how to reach', 'directions', 'navigate',
  'route to', 'way to', 'which building', 'show on map', 'open map', 'nearby', 'facilities', 'departments in', 'what departments',
];
const REQUEST_STATUS_PHRASES = [
  'my request', 'my requests', 'request status', 'ticket status', 'track my', 'check status', 'update on',
];
const KNOWLEDGE_PHRASES = [
  'what services', 'opening hours', 'open hours', 'when does', 'policy', 'rules', 'procedure', 'how does', 'tell me about',
];

function findBuildingMention(text: string, buildingList: Building[]): Building | undefined {
  const lower = text.toLowerCase();
  return buildingList.find(
    (b) => lower.includes(b.name.toLowerCase()) || lower.includes(b.shortName.toLowerCase()) || lower.includes(b.id),
  );
}

function findDepartmentMention(text: string) {
  const lower = text.toLowerCase();
  const direct = departments.find(
    (d) =>
      lower.includes(d.name.toLowerCase()) ||
      lower.includes(d.assignmentGroup.toLowerCase()) ||
      lower.includes(d.id.toLowerCase()),
  );
  if (direct) return direct;
  const aliasMap: Array<[string, string]> = [
    ['accounts', 'finance'],
    ['fee', 'finance'],
    ['exam', 'exam'],
    ['examination', 'exam'],
    ['scholarship', 'scholarship'],
    ['placement', 'placement'],
    ['counselling', 'wellness'],
    ['counseling', 'wellness'],
    ['wellness', 'wellness'],
    ['hostel', 'hostel'],
    ['transport', 'transport'],
    ['shuttle', 'transport'],
    ['library', 'library'],
    ['it ', 'it'],
    ['it?', 'it'],
    ['it.', 'it'],
    ['helpdesk', 'helpdesk'],
    ['security', 'security'],
    ['health', 'health'],
    ['clinic', 'health'],
    ['academic', 'academics'],
  ];
  for (const [alias, id] of aliasMap) {
    if (lower.includes(alias)) return getDepartment(id);
  }
  return undefined;
}

export async function runCampusAgent(rawMessage: string, ctx: AgentContext): Promise<AgentTurnResult> {
  const text = rawMessage.trim();
  const lower = text.toLowerCase();
  const buildingList = ctx.buildings && ctx.buildings.length > 0 ? ctx.buildings : defaultBuildings;
  const toolsUsed: string[] = [];

  // 1. Explicit Request ID lookup (e.g., STU-2026-0001) or "check my requests"
  const reqIdMatch = text.match(/STU-\d{4}-\d{4}/i);
  const asksRequestStatus = Boolean(reqIdMatch) || REQUEST_STATUS_PHRASES.some((p) => lower.includes(p));
  if (asksRequestStatus) {
    if (!ctx.user) {
      return {
        reply: 'To inspect or track your personal support requests securely, please sign in first so I can verify your account permissions.',
        toolsUsed: ['authCheck()'],
      };
    }

    if (reqIdMatch) {
      const id = reqIdMatch[0].toUpperCase();
      toolsUsed.push(`getRequestStatus("${id}")`);
      try {
        const req = await campusTools.getRequestStatus(id);
        if (!req) {
          return { reply: `I could not find a support request with ID ${id} in your accessible records.`, toolsUsed };
        }
        const dept = getDepartment(req.assignedDepartmentId || req.triage.departmentId);
        return {
          reply: `Request ${req.id} (${req.triage.category}) is currently **${req.status}** with ${dept?.name ?? 'the assigned department'}.`,
          toolsUsed,
          actionCard: {
            kind: 'requests',
            title: `Request ${req.id} Status`,
            departmentId: dept?.id,
            requests: [req],
          },
        };
      } catch (err) {
        return {
          reply: err instanceof Error ? err.message : `Unable to retrieve request ${id} due to access restrictions.`,
          toolsUsed,
        };
      }
    }

    toolsUsed.push('getStudentRequests()');
    const list: SupportRequest[] = await campusTools.getStudentRequests();
    if (list.length === 0) {
      return {
        reply: 'You have no support requests yet. Describe any issue here and I can classify it and create a request for you.',
        toolsUsed,
      };
    }
    return {
      reply: `You currently have ${list.length} accessible support request${list.length === 1 ? '' : 's'}. Here are your most recent updates:`,
      toolsUsed,
      actionCard: {
        kind: 'requests',
        title: `Your Recent Requests (${list.length})`,
        requests: list.slice(0, 4),
      },
    };
  }

  // 2. Building-specific query (e.g., "What departments are available here?" or "Show Library & IT Centre")
  const contextBuilding = ctx.selectedBuildingId ? buildingList.find((b) => b.id === ctx.selectedBuildingId) : undefined;
  const mentionedBuilding = findBuildingMention(text, buildingList) ?? (lower.includes('here') || lower.includes('this building') ? contextBuilding : undefined);
  const asksLocationOrRoute = LOCATION_PHRASES.some((p) => lower.includes(p));
  const mentionedDept = findDepartmentMention(text);

  // Check if message also expresses a problem to triage (hybrid: e.g. "Where is the Scholarship Office? My scholarship has not been credited.")
  const triage = classifyText(text);
  const hasRealProblemSignals = triage.signals.some((s) => s.startsWith('keyword:') || s.startsWith('safety:') || s.includes('blocking') || s.includes('time pressure'));

  // Pure building info / route query
  if ((asksLocationOrRoute || mentionedBuilding) && !hasRealProblemSignals) {
    if (mentionedBuilding && (lower.includes('what departments') || lower.includes('here') || lower.includes('this building') || lower.includes('facilities') || !mentionedDept)) {
      toolsUsed.push(`getBuildingDetails("${mentionedBuilding.id}")`);
      const details = campusTools.getBuildingDetails(mentionedBuilding.id, buildingList);
      if (details) {
        // Also calculate route from default start or explicit "from X"
        const fromMatch = lower.match(/from\s+([a-z0-9 &]+)/i);
        const fromBld = (fromMatch ? findBuildingMention(fromMatch[1], buildingList) : undefined) ?? buildingList.find((b) => b.id === (ctx.defaultStartBuildingId || 'main-gate'));
        let distM: number | undefined;
        let durS: number | undefined;
        let steps: string[] | undefined;
        if (fromBld && fromBld.id !== details.building.id) {
          toolsUsed.push(`calculateCampusRoute("${fromBld.id}", "${details.building.id}")`);
          const routeOut = campusTools.calculateCampusRoute(fromBld.id, details.building.id);
          if (routeOut.status === 'ok' && routeOut.routes[0]) {
            distM = routeOut.routes[0].outdoorMeters;
            durS = routeOut.routes[0].outdoorSeconds;
            steps = routeOut.routes[0].steps.map((s) => s.text);
          }
        }
        const deptNames = details.departments.map((d) => `${d.name} (${d.room})`).join(', ') || 'No configured departments inside this landmark';
        return {
          reply: `${details.building.name} (${details.building.openHours}) houses: ${deptNames}.`,
          toolsUsed,
          actionCard: {
            kind: distM ? 'route' : 'building',
            title: details.building.name,
            buildingId: details.building.id,
            departmentId: details.departments[0]?.id,
            fromBuildingId: fromBld?.id,
            distanceMeters: distM,
            durationSeconds: durS,
            steps,
            facts: [
              { label: 'Category', value: details.building.category },
              { label: 'Floors', value: String(details.building.floors.length) },
              { label: 'Hours', value: details.building.openHours },
              { label: 'Services', value: details.building.services.join(', ') },
              { label: 'Accessibility', value: details.building.accessibility.join(', ') },
            ],
          },
        };
      }
    }

    if (mentionedDept) {
      toolsUsed.push(`findDepartmentLocation("${mentionedDept.id}")`);
      const loc = campusTools.findDepartmentLocation(mentionedDept.id, buildingList);
      if (loc && loc.building) {
        const startId = ctx.defaultStartBuildingId || 'main-gate';
        toolsUsed.push(`calculateCampusRoute("${startId}", "${loc.building.id}")`);
        const routeOut = campusTools.calculateCampusRoute(startId, loc.building.id);
        const r0 = routeOut.status === 'ok' ? routeOut.routes[0] : undefined;
        return {
          reply: `${loc.department.name} is in **${loc.building.name}** (${loc.department.room}, Floor ${loc.department.floor}, ${loc.department.hours}).${r0 ? ` Walking from ${buildingList.find((b) => b.id === startId)?.shortName ?? 'Main Gate'} takes about ${formatDuration(r0.outdoorSeconds)} (${formatDistance(r0.outdoorMeters)}).` : ''}`,
          toolsUsed,
          actionCard: {
            kind: 'route',
            title: loc.department.name,
            departmentId: loc.department.id,
            buildingId: loc.building.id,
            fromBuildingId: startId,
            distanceMeters: r0?.outdoorMeters,
            durationSeconds: r0?.outdoorSeconds,
            steps: r0?.steps.map((s) => s.text),
            facts: [
              { label: 'Building', value: loc.building.name },
              { label: 'Room & Floor', value: `${loc.department.room} · Floor ${loc.department.floor}` },
              { label: 'Role', value: loc.department.staffRole },
              { label: 'Hours', value: loc.department.hours },
            ],
          },
        };
      }
    }
  }

  // 3. University Knowledge query (when asking about policies/services/hours without urgency/safety)
  const hasUrgencyOrSafety = triage.priority === 'High' || triage.priority === 'Urgent' || triage.signals.some((s) => s.includes('blocking') || s.includes('time pressure') || s.startsWith('safety:'));
  if (KNOWLEDGE_PHRASES.some((p) => lower.includes(p)) && !hasUrgencyOrSafety) {
    toolsUsed.push('queryUniversityKnowledge()');
    const entries = campusTools.queryUniversityKnowledge(text);
    if (entries.length > 0) {
      const top = entries[0];
      const dept = getDepartment(top.departmentId);
      return {
        reply: `${top.summary} ${top.guidance}`,
        toolsUsed,
        actionCard: {
          kind: 'knowledge',
          title: top.topic,
          departmentId: top.departmentId,
          buildingId: dept?.buildingId,
          facts: dept
            ? [
                { label: 'Responsible Desk', value: `${dept.name} (${dept.assignmentGroup})` },
                { label: 'Services', value: dept.services.join(', ') },
                { label: 'Location', value: `${dept.room} · Floor ${dept.floor}` },
                { label: 'Hours', value: dept.hours },
              ]
            : undefined,
        },
      };
    }
  }

  // 4. Problem Triage (+ optional location lookup if user asked "Where is X? My X has a problem")
  toolsUsed.push('classifyText()');
  const dept = getDepartment(triage.departmentId) ?? getDepartment('helpdesk')!;
  toolsUsed.push(`findDepartmentLocation("${dept.id}")`);

  const locNote = asksLocationOrRoute
    ? ` It is located in **${buildingList.find((b) => b.id === dept.buildingId)?.name ?? dept.buildingId}** (${dept.room}).`
    : '';

  const reply = triage.needsClarification
    ? 'I need a bit more detail to avoid routing this to the wrong department. Here is my preliminary analysis:'
    : `${triage.summary.split('. "')[0]}.${locNote} Review the details below and confirm if you would like me to submit this request.`;

  return {
    reply,
    toolsUsed,
    triage,
    clarifyingContext: text,
  };
}
