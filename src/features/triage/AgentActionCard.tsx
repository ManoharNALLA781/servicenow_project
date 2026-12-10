import { Link } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from '../../components/Badges';
import { IconArrowRight, IconBuilding, IconPin } from '../../components/Icons';
import { formatDistance, formatDuration } from '../../services/navigation/format';
import type { AgentActionPayload } from '../../types';

interface Props {
  card: AgentActionPayload;
  onNavigateMap?: (target: { deptId?: string; buildingId?: string; fromId?: string }) => void;
}

export default function AgentActionCard({ card, onNavigateMap }: Props) {
  const mapUrl = card.departmentId
    ? `/map?dept=${card.departmentId}${card.fromBuildingId ? `&from=${card.fromBuildingId}` : ''}`
    : card.buildingId
      ? `/map?building=${card.buildingId}${card.fromBuildingId ? `&from=${card.fromBuildingId}` : ''}`
      : '/map';

  return (
    <div className="agent-action-card">
      <div className="result-head">
        <span className="eyebrow"><IconBuilding /> {card.title}</span>
        {card.distanceMeters !== undefined && card.durationSeconds !== undefined && (
          <span className="chip">{formatDistance(card.distanceMeters)} · {formatDuration(card.durationSeconds)}</span>
        )}
      </div>

      {card.facts && card.facts.length > 0 && (
        <dl>
          {card.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {card.steps && card.steps.length > 0 && (
        <ol className="agent-steps">
          {card.steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      )}

      {card.requests && card.requests.length > 0 && (
        <div className="agent-req-list">
          {card.requests.map((r) => (
            <Link key={r.id} to={`/requests?req=${encodeURIComponent(r.id)}`} className="agent-req-item">
              <div className="ticket-row-top">
                <strong className="mono">{r.id}</strong>
                <div className="row-badges">
                  <PriorityBadge priority={r.triage.priority} />
                  <StatusBadge status={r.status} />
                </div>
              </div>
              <small>{r.triage.category} — {r.message.slice(0, 80)}</small>
            </Link>
          ))}
        </div>
      )}

      {(card.departmentId || card.buildingId) && (
        <div className="actions">
          {onNavigateMap ? (
            <button
              type="button"
              className="primary sm"
              onClick={() => onNavigateMap({ deptId: card.departmentId, buildingId: card.buildingId, fromId: card.fromBuildingId })}
            >
              <IconPin /> Show &amp; Navigate on Map
            </button>
          ) : (
            <Link className="primary sm" to={mapUrl}>
              <IconPin /> Open on campus map <IconArrowRight />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
