import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { PriorityBadge } from '../components/Badges';
import {
  IconArrowRight,
  IconChat,
  IconMap,
  IconMoon,
  IconSend,
  IconShield,
  IconSparkles,
  IconSun,
} from '../components/Icons';
import { useAuth } from '../contexts/AuthContext';
import { getDepartment } from '../data/departments';
import CampusPreviewNavigator from '../features/landing/CampusPreviewNavigator';
import DepartmentRoutingNetwork from '../features/landing/DepartmentRoutingNetwork';
import {
  CaseManagementPreview,
  ServiceNowArchitectureShowcase,
  StudentTrackingPreview,
} from '../features/landing/EnterpriseShowcase';
import { classifyText } from '../services/triage/engine';
import type { TriageResult } from '../types';

const PROBLEM_CARDS = [
  {
    code: '01 · Academics',
    title: 'Attendance Shortage',
    body: 'Students unsure whether condonation goes to Academic Affairs, faculty advisors, or the Exam Cell.',
    sample: 'My attendance is below 75% due to medical leave and I need condonation approval',
  },
  {
    code: '02 · Financial Aid',
    title: 'Scholarship Delay',
    body: 'Urgent fee deadlines collide with delayed disbursements and unclear verification offices.',
    sample: 'I have not received my scholarship, and my semester fee deadline is tomorrow.',
  },
  {
    code: '03 · Examinations',
    title: 'Examination Confusion',
    body: 'Missing hall tickets, revaluation deadlines, and marks memo queries lost in generic inboxes.',
    sample: "I can't download my hall ticket and my semester exam is tomorrow morning",
  },
  {
    code: '04 · Careers',
    title: 'Placement Support',
    body: 'Internship NOCs, drive eligibility questions, and offer-letter approvals need coordinator routing.',
    sample: 'I need an internship NOC letter and campus placement drive eligibility check',
  },
  {
    code: '05 · Wayfinding',
    title: 'Locating Departments',
    body: 'Students waste valuable time walking between campus blocks searching for the right room.',
    sample: 'The wifi in my hostel room is disconnecting and I do not know where IT Helpdesk is',
  },
];

const AI_STAGES = [
  'Problem understanding',
  'AI category detection',
  'Priority classification',
  'Department identification',
  'Automatic case creation',
  'Routing confirmation',
];

const NODE_SAMPLE_QUERIES: Record<string, string> = {
  academics: 'My attendance is below 75% due to medical leave and I need condonation approval',
  finance: 'I was charged twice for my semester tuition fee payment and need a refund',
  scholarship: 'I have not received my scholarship, and my semester fee deadline is tomorrow.',
  exam: "I can't download my hall ticket and my semester exam is tomorrow morning",
  placement: 'I need an internship NOC letter and campus placement drive eligibility check',
  wellness: 'I am feeling overwhelmed with exam anxiety and would like counselling support',
  hostel: 'My hostel room allotment and mess complaint need attention from the warden',
  transport: 'I need to renew my campus shuttle bus pass for Monday',
  it: 'WiFi is down in hostel block B since morning and LMS login is failing',
};

const SUGGESTED_ISSUES = [
  'I have not received my scholarship, and my semester fee deadline is tomorrow.',
  "I can't download my hall ticket and the exam is tomorrow",
  'WiFi is down in hostel block B since morning',
  'I need to renew my campus shuttle bus pass for Monday',
];

export default function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();

  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('theme') as 'light' | 'dark') || 'light');
  const [input, setInput] = useState(SUGGESTED_ISSUES[0]);
  const [activeMessage, setActiveMessage] = useState(SUGGESTED_ISSUES[0]);
  const [triage, setTriage] = useState<TriageResult>(() => classifyText(SUGGESTED_ISSUES[0]));
  const [analyzing, setAnalyzing] = useState(false);
  const [stageIdx, setStageIdx] = useState(5);
  const [history, setHistory] = useState<Array<{ text: string; result: TriageResult }>>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  const runAnalysis = (text: string) => {
    const clean = text.trim();
    if (!clean) {
      setErrorMsg('Please describe a student issue before running triage.');
      return;
    }
    setErrorMsg(null);
    setInput(clean);
    setAnalyzing(true);
    setStageIdx(0);

    const stepMs = prefersReduced ? 20 : 110;
    AI_STAGES.forEach((_, idx) => {
      window.setTimeout(() => {
        setStageIdx(idx);
        if (idx === AI_STAGES.length - 1) {
          const result = classifyText(clean);
          setActiveMessage(clean);
          setTriage(result);
          setHistory((prev) => [{ text: clean, result }, ...prev.slice(0, 3)]);
          setAnalyzing(false);
        }
      }, (idx + 1) * stepMs);
    });
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    runAnalysis(input);
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  const activeDept = getDepartment(triage.departmentId) ?? getDepartment('helpdesk')!;
  const portalHome = user?.role === 'admin' ? '/admin' : user?.role === 'staff' ? '/staff' : user?.role === 'student' ? '/student' : '/login';

  return (
    <div className="apple-page">
      {/* Minimal Apple-Style Navigation Bar */}
      <header className="apple-nav">
        <div className="apple-nav-inner">
          <Link to="/" className="brand brand-link">
            <span className="logo">C</span>
            <div>
              <span className="brand-name">CampusAssist</span>
              <span className="brand-sub">Student Support Intelligence</span>
            </div>
          </Link>

          <nav className="apple-links" aria-label="Platform sections">
            <a href="#section-problem">Overview</a>
            <a href="#section-triage">AI Triage</a>
            <a href="#section-routing">Routing</a>
            <a href="#section-map">Campus Map</a>
            <a href="#section-servicenow">ServiceNow</a>
          </nav>

          <div className="apple-nav-actions">
            <button
              type="button"
              className="surface-icon-btn"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
            <Link className="secondary sm" to="/map">Campus Map</Link>
            {user ? (
              <button type="button" className="primary sm" onClick={() => navigate(portalHome)}>
                Open Portal <IconArrowRight />
              </button>
            ) : (
              <Link className="primary sm" to="/login">
                Get Started
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="apple-hero" id="section-hero">
        <div className="apple-hero-inner">
          <motion.span
            className="apple-pill"
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <IconSparkles /> AI-Powered Student Triage &amp; Smart Department Routing
          </motion.span>

          <motion.h1
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.05 }}
          >
            Student support, <span>reimagined with AI.</span>
          </motion.h1>

          <motion.p
            className="apple-hero-sub"
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.1 }}
          >
            One intelligent platform. Every student problem. The right department, priority, and campus directions — automatically.
          </motion.p>

          <motion.div
            className="apple-cta-row"
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.15 }}
          >
            <Link className="primary btn-lg" to="/login">
              Get Started <IconArrowRight />
            </Link>
            <button type="button" className="secondary btn-lg" onClick={() => scrollTo('section-problem')}>
              Explore Platform
            </button>
            <Link className="secondary btn-lg" to="/map?mode=globe">
              <IconMap /> Explore 3D Globe
            </Link>
            <Link className="secondary btn-lg" to="/assistant">
              <IconChat /> Open AI Assistant
            </Link>
          </motion.div>

          <motion.div
            className="apple-campus-frame"
            initial={prefersReduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2 }}
          >
            <img
              src="/images/apple-campus-hero.jpg"
              alt="Modern sunlit university campus with glass pavilions, green lawns, and students walking along clean stone pathways"
            />
            <div className="hero-caption-bar">
              <div>
                <b>Live Triage Preview:</b> <span>“{activeMessage}”</span>
              </div>
              <div className="row-badges">
                <PriorityBadge priority={triage.priority} />
                <span className="chip">{activeDept.name}</span>
                <span className="chip">{Math.round(triage.confidence * 100)}% confidence</span>
                <Link className="text-btn" to={`/map?dept=${activeDept.id}`}>Locate on map <IconArrowRight /></Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Problem Scenarios */}
      <section className="apple-band alt" id="section-problem">
        <div className="apple-wrap">
          <motion.div
            className="apple-head"
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4 }}
          >
            <span className="apple-kicker">Why CampusAssist</span>
            <h2>Students shouldn&apos;t have to search for the right department.</h2>
            <p>University support should be effortless, clear, and accessible. Select any real student scenario below to test live AI routing.</p>
          </motion.div>

          <div className="problem-grid">
            {PROBLEM_CARDS.map((card, i) => (
              <motion.button
                key={card.code}
                type="button"
                className="problem-card"
                initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: prefersReduced ? 0 : i * 0.05 }}
                onClick={() => {
                  runAnalysis(card.sample);
                  scrollTo('section-triage');
                }}
              >
                <span className="problem-tag">{card.code}</span>
                <h3>{card.title}</h3>
                <p>{card.body}</p>
                <span className="problem-cta">Try in AI Triage <IconArrowRight /></span>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* AI Triage Experience */}
      <section className="apple-band" id="section-triage">
        <div className="apple-wrap">
          <div className="apple-head">
            <span className="apple-kicker">AI Triage Experience</span>
            <h2>Understand the problem. Route with clarity.</h2>
            <p>Powered by our live <code>classifyText</code> triage engine (local rules fallback with multilingual &amp; safety detection).</p>
          </div>

          <div className="triage-studio">
            <div className="apple-card">
              <div className="panel-head">
                <h3>Describe a Student Problem</h3>
                <span className="chip">{triage.provider}</span>
              </div>

              <div className="preview-chips" style={{ marginBottom: 12 }}>
                {SUGGESTED_ISSUES.map((s, idx) => (
                  <button
                    key={s}
                    type="button"
                    className={`chip btn${input === s ? ' on' : ''}`}
                    onClick={() => runAnalysis(s)}
                  >
                    Example {idx + 1}
                  </button>
                ))}
              </div>

              <form onSubmit={handleFormSubmit} style={{ display: 'grid', gap: 10 }}>
                <label htmlFor="story-triage-input" className="sr-only">Describe a student problem</label>
                <input
                  id="story-triage-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="e.g. I have not received my scholarship, and my semester fee deadline is tomorrow."
                  style={{ padding: '12px 16px', borderRadius: 14, border: '1px solid var(--border)', background: 'var(--surface-2)' }}
                />
                {errorMsg && <div className="alert-err">{errorMsg}</div>}
                <div className="actions" style={{ marginTop: 0 }}>
                  <button type="submit" className="primary" disabled={analyzing}>
                    <IconSend /> {analyzing ? 'Analyzing…' : 'Analyze & Route'}
                  </button>
                  <button type="button" className="secondary" onClick={() => { setInput(''); setErrorMsg(null); }}>
                    Clear
                  </button>
                  <Link className="secondary" to="/assistant">Open Full AI Chat</Link>
                </div>
              </form>

              <div className="stage-list" aria-label="AI Triage Stages">
                {AI_STAGES.map((label, i) => {
                  const done = !analyzing && i <= stageIdx;
                  const active = analyzing && i === stageIdx;
                  return (
                    <div key={label} className={`stage-item${done ? ' done' : ''}${active ? ' active' : ''}`}>
                      <span className="stage-dot">{done ? '✓' : i + 1}</span>
                      <span>{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="apple-card" style={{ display: 'grid', gap: 12 }}>
              <div className="result-head">
                <span className="eyebrow">Analysis Result</span>
                <span className="badge s-resolved">{analyzing ? 'Processing…' : 'Analysis Completed'}</span>
              </div>

              {triage.safetyNotice && (
                <div className="safety"><IconShield /><span>{triage.safetyNotice}</span></div>
              )}

              <div className="analysis-kv">
                <div className="kv-box">
                  <small>Detected Issue</small>
                  <b>{triage.category}</b>
                </div>
                <div className="kv-box">
                  <small>Category ID</small>
                  <b>{triage.categoryId.toUpperCase()}</b>
                </div>
                <div className="kv-box">
                  <small>Priority</small>
                  <div><PriorityBadge priority={triage.priority} /></div>
                </div>
                <div className="kv-box">
                  <small>Assigned Department</small>
                  <b>{activeDept.name}</b>
                </div>
              </div>

              <div className="triage-meta" style={{ marginTop: 0 }}>
                <p><strong>Reasoning:</strong> {triage.reason}</p>
                <p><strong>Recommended Action:</strong> {triage.recommendedAction}</p>
              </div>

              <div className="confidence" style={{ marginTop: 0 }}>
                <div className="conf-row">
                  <span>Confidence {Math.round(triage.confidence * 100)}%</span>
                  <span>{triage.detectedLanguage}</span>
                </div>
                <div className="bar"><i style={{ width: `${triage.confidence * 100}%` }} /></div>
              </div>

              <div className="actions" style={{ marginTop: 4 }}>
                <button type="button" className="secondary sm" onClick={() => scrollTo('section-map')}>
                  <IconMap /> View Route Below
                </button>
                <Link className="primary sm" to="/login?role=student">
                  Submit &amp; Track in Portal <IconArrowRight />
                </Link>
              </div>

              {history.length > 1 && (
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                  <small className="muted">Recent Analyses:</small>
                  <div className="chips" style={{ marginTop: 6 }}>
                    {history.map((h, idx) => (
                      <button key={idx} type="button" className="chip btn" onClick={() => runAnalysis(h.text)}>
                        {h.result.category} ({h.result.priority})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Department Routing Network */}
      <section className="apple-band alt" id="section-routing">
        <div className="apple-wrap">
          <div className="apple-head">
            <span className="apple-kicker">Intelligent Department Routing</span>
            <h2>Right problem. Right department. Automatically.</h2>
            <p>Connected live to the classification result above. Click any department node to simulate routing for that office.</p>
          </div>
          <DepartmentRoutingNetwork
            triage={triage}
            onSelectDept={(deptId) => {
              const sample = NODE_SAMPLE_QUERIES[deptId];
              if (sample) runAnalysis(sample);
            }}
          />
        </div>
      </section>

      {/* Smart Campus Navigation */}
      <section className="apple-band" id="section-map">
        <div className="apple-wrap">
          <div className="apple-head">
            <span className="apple-kicker">Smart Campus Navigation</span>
            <h2>Not just finding the right department. Finding the way there.</h2>
            <p>Switch seamlessly between the interactive 3D Earth digital twin, Satellite view, and walkable Campus Map with turn-by-turn directions.</p>
            <div className="actions" style={{ marginTop: 6 }}>
              <Link className="secondary sm" to="/map?mode=globe">Open 3D Globe View</Link>
              <Link className="secondary sm" to="/map?mode=satellite">Open Satellite View</Link>
              <Link className="primary sm" to="/map">Open Interactive Map</Link>
            </div>
          </div>
          <CampusPreviewNavigator routedDeptId={activeDept.id} />
        </div>
      </section>

      {/* Department Case Management */}
      <section className="apple-band alt" id="section-cases">
        <div className="apple-wrap">
          <div className="apple-head">
            <span className="apple-kicker">Department Workspace</span>
            <h2>Every request reaches the people responsible for solving it.</h2>
            <p>Clean department queues with priority indicators, status updates, private internal notes, and SLA breach alerts.</p>
          </div>
          <CaseManagementPreview activeTriage={triage} activeMessage={activeMessage} />
        </div>
      </section>

      {/* Student Request Tracking */}
      <section className="apple-band" id="section-tracking">
        <div className="apple-wrap">
          <div className="apple-head">
            <span className="apple-kicker">Student Transparency</span>
            <h2>Complete visibility. From submission to resolution.</h2>
            <p>Track every step across submission, AI classification, assignment, investigation, and final resolution.</p>
          </div>
          <StudentTrackingPreview activeTriage={triage} activeMessage={activeMessage} />
        </div>
      </section>

      {/* ServiceNow Architecture */}
      <section className="apple-band alt" id="section-servicenow">
        <div className="apple-wrap">
          <div className="apple-head">
            <span className="apple-kicker">Enterprise Architecture</span>
            <h2>Powered by intelligent automation and ServiceNow workflows.</h2>
            <p>Transparent boundary between operational local prototype capabilities and ready-to-connect ServiceNow Table API modules.</p>
          </div>
          <ServiceNowArchitectureShowcase />
        </div>
      </section>

      {/* Closing CTA */}
      <section className="apple-closing" id="section-vision">
        <motion.div
          className="apple-closing-inner"
          initial={prefersReduced ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
        >
          <span className="apple-kicker">Ready for Campus Operations</span>
          <h2>Every student deserves the right support.</h2>
          <p>Sign in as a Student, Department Staff member, or College Administrator to explore the complete role-based system.</p>
          <div className="apple-cta-row">
            <Link className="primary btn-lg" to="/login">
              Get Started <IconArrowRight />
            </Link>
            <Link className="secondary btn-lg" to="/map">
              Open Campus Map
            </Link>
          </div>
        </motion.div>
      </section>

      <footer className="apple-footer">
        <div className="foot-inner">
          <div className="brand">
            <span className="logo">C</span>
            <span>CampusAssist — Student Support Intelligence</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Prototype university support platform · Sample campus data · Demo authentication · ServiceNow Table API ready
          </p>
        </div>
      </footer>
    </div>
  );
}
