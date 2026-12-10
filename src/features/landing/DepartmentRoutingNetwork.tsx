import { motion, useReducedMotion } from 'framer-motion';
import { getDepartment } from '../../data/departments';
import type { TriageResult } from '../../types';
import { PriorityBadge } from '../../components/Badges';
import { IconCheck, IconSparkles } from '../../components/Icons';

interface NetworkNode {
  deptId: string;
  label: string;
  x: number;
  y: number;
}

const NODES: NetworkNode[] = [
  { deptId: 'academics', label: 'Academic Department', x: 130, y: 66 },
  { deptId: 'finance', label: 'Accounts Department', x: 360, y: 42 },
  { deptId: 'scholarship', label: 'Scholarship Office', x: 590, y: 66 },
  { deptId: 'exam', label: 'Examination Cell', x: 642, y: 185 },
  { deptId: 'placement', label: 'Placement Cell', x: 595, y: 318 },
  { deptId: 'wellness', label: 'Counselling Centre', x: 430, y: 374 },
  { deptId: 'hostel', label: 'Hostel Office', x: 245, y: 374 },
  { deptId: 'transport', label: 'Transport Department', x: 112, y: 312 },
  { deptId: 'it', label: 'IT Support', x: 86, y: 185 },
];

const HUB = { x: 360, y: 210 };

interface Props {
  triage: TriageResult;
  onSelectDept?: (deptId: string) => void;
}

export default function DepartmentRoutingNetwork({ triage, onSelectDept }: Props) {
  const prefersReduced = useReducedMotion();
  const activeDeptId = NODES.some((n) => n.deptId === triage.departmentId) ? triage.departmentId : 'scholarship';
  const activeNode = NODES.find((n) => n.deptId === activeDeptId) ?? NODES[0];
  const dept = getDepartment(triage.departmentId) ?? getDepartment('helpdesk')!;

  const curvePath = (n: NetworkNode) => {
    const cx = (HUB.x + n.x) / 2;
    const cy = (HUB.y + n.y) / 2 - (n.y < HUB.y ? 18 : -18);
    return `M ${HUB.x} ${HUB.y} Q ${cx} ${cy} ${n.x} ${n.y}`;
  };

  const activePath = curvePath(activeNode);

  return (
    <div className="routing-stage">
      <div className="network-canvas">
        <svg viewBox="0 0 720 420" className="network-svg" role="img" aria-label="AI Department Routing Network">
          {NODES.map((n) => {
            const isMatch = n.deptId === triage.departmentId;
            return (
              <path
                key={n.deptId}
                d={curvePath(n)}
                className={`net-edge${isMatch ? ' active' : ''}`}
              />
            );
          })}

          {!prefersReduced && NODES.some((n) => n.deptId === triage.departmentId) && (
            <circle key={triage.departmentId} r="5.5" fill="var(--accent)">
              <animateMotion dur="1.5s" repeatCount="indefinite" path={activePath} />
            </circle>
          )}

          <g transform={`translate(${HUB.x}, ${HUB.y})`}>
            <circle r="48" fill="var(--accent-soft)" />
            <circle r="36" className="net-hub" />
            <text textAnchor="middle" y="-2" fill="#FFFFFF" fontSize="11.5" fontWeight="700">AI TRIAGE</text>
            <text textAnchor="middle" y="13" fill="#E5F1FF" fontSize="9.5" fontWeight="600">ENGINE</text>
          </g>

          {NODES.map((n) => {
            const isMatch = n.deptId === triage.departmentId;
            const w = Math.max(118, n.label.length * 6.8 + 20);
            return (
              <g
                key={n.deptId}
                transform={`translate(${n.x}, ${n.y})`}
                className={`net-node${isMatch ? ' active' : ''}`}
                style={{ cursor: onSelectDept ? 'pointer' : 'default' }}
                onClick={() => onSelectDept?.(n.deptId)}
              >
                <rect x={-w / 2} y="-19" width={w} height="38" rx="12" />
                <text textAnchor="middle" y="4">{n.label}</text>
              </g>
            );
          })}
        </svg>
      </div>

      <motion.div
        key={`${triage.departmentId}-${triage.categoryId}`}
        className="apple-card"
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="result-head">
          <span className="eyebrow"><IconSparkles /> Routing Confirmation</span>
          <PriorityBadge priority={triage.priority} />
        </div>
        <h3>{dept.name}</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          Detected category <b>{triage.category}</b> routes automatically to <b>{dept.assignmentGroup}</b>.
        </p>

        <div className="analysis-kv">
          <div className="kv-box">
            <small>Assignment Group</small>
            <b>{dept.assignmentGroup}</b>
          </div>
          <div className="kv-box">
            <small>Confidence</small>
            <b>{Math.round(triage.confidence * 100)}%</b>
          </div>
          <div className="kv-box">
            <small>Responsible Role</small>
            <b>{dept.staffRole}</b>
          </div>
          <div className="kv-box">
            <small>Campus Location</small>
            <b>{dept.room}</b>
          </div>
        </div>

        <div className="triage-meta" style={{ marginTop: 8 }}>
          <p><IconCheck /> <strong>Confirmed:</strong> {triage.reason}</p>
        </div>
      </motion.div>
    </div>
  );
}
