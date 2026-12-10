import { Link } from 'react-router-dom';
import { PriorityBadge } from '../../components/Badges';
import { IconAlert, IconPin, IconShield, IconSparkles } from '../../components/Icons';
import { getDepartment } from '../../data/departments';
import type { TriageResult } from '../../types';

interface Props {
  triage: TriageResult;
  requestId?: string;
  submitting?: boolean;
  onSubmit?: () => void;
  onClarifyOption?: (reply: string) => void;
  onNavigateMap?: (target: { deptId: string }) => void;
}

export default function TriageResultCard({ triage, requestId, submitting, onSubmit, onClarifyOption, onNavigateMap }: Props) {
  const dept = getDepartment(triage.departmentId);
  if (!dept) return null;
  const rows: [string, string][] = [
    ['Category', triage.category],
    ['Assigned department', dept.name],
    ['Assignment group', triage.assignmentGroup ?? dept.assignmentGroup],
    ['Responsible role', dept.staffRole],
    ['Location', `${dept.room} · Floor ${dept.floor}`],
    ['Request ID', requestId ?? 'Assigned on submit'],
  ];

  return (
    <div className="result-card">
      {triage.safetyNotice && (
        <div className="safety"><IconShield /><span>{triage.safetyNotice}</span></div>
      )}
      <div className="result-head">
        <span className="eyebrow">AI triage result</span>
        <div className="row-badges">
          {triage.detectedLanguage && triage.detectedLanguage !== 'English' && (
            <span className="chip">{triage.detectedLanguage}</span>
          )}
          <PriorityBadge priority={triage.priority} />
        </div>
      </div>
      <div className="chips" style={{ marginTop: 0, marginBottom: 10 }}>
        <span className="chip">1. Understood</span>
        <span className="chip">2. Categorized</span>
        <span className="chip">3. Prioritized</span>
        <span className="chip">{requestId ? '4. Case Created' : '4. Ready to Route'}</span>
      </div>
      <dl>
        {rows.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
      </dl>
      {triage.reason && (
        <div className="triage-meta">
          <p className="reason"><strong>Why:</strong> {triage.reason}</p>
          {triage.recommendedAction && <p className="next-action"><strong>Recommended:</strong> {triage.recommendedAction}</p>}
        </div>
      )}
      <div className="confidence">
        <div className="conf-row">
          <span>Confidence {Math.round(triage.confidence * 100)}%</span>
          <span className="provider-tag">{triage.provider}</span>
        </div>
        <div className="bar"><i style={{ width: `${triage.confidence * 100}%` }} /></div>
      </div>
      {triage.signals.length > 0 && (
        <div className="chips">{triage.signals.slice(0, 6).map((s) => <span key={s} className="chip">{s}</span>)}</div>
      )}
      {triage.needsClarification && !requestId && (
        <div className="clarify-box">
          <div className="clarify-head"><IconAlert /> <span>Low confidence — quick clarification helps route accurately</span></div>
          {triage.clarifyingQuestions?.map((q) => <p key={q} className="clarify-q">{q}</p>)}
          {onClarifyOption && (
            <div className="chips">
              {['Exams / Hall ticket', 'Fees / Scholarship', 'Hostel / Wi-Fi', 'Transport / Bus pass'].map((opt) => (
                <button key={opt} type="button" className="chip btn" onClick={() => onClarifyOption(`It is related to ${opt}`)}>
                  <IconSparkles /> {opt}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {triage.autoEscalate && <p className="hint">Urgent priority — this request will be escalated automatically to human responders.</p>}
      <div className="actions">
        {onSubmit && !requestId && (
          <button className="primary" onClick={onSubmit} disabled={submitting}>
            {submitting ? 'Submitting…' : triage.needsClarification ? 'Submit to Help Desk anyway' : 'Submit request'}
          </button>
        )}
        {onNavigateMap ? (
          <button type="button" className="secondary" onClick={() => onNavigateMap({ deptId: dept.id })}>
            <IconPin /> Navigate to {dept.name}
          </button>
        ) : (
          <Link className="secondary" to={`/map?dept=${dept.id}`}><IconPin /> Open on campus map</Link>
        )}
        {requestId && <Link className="secondary" to="/requests">Track request</Link>}
      </div>
    </div>
  );
}
