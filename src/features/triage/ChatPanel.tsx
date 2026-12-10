import { useEffect, useRef, useState } from 'react';
import { IconCheck, IconRefresh, IconSend, IconSparkles } from '../../components/Icons';
import { useToast } from '../../components/Toast';
import AgentActionCard from './AgentActionCard';
import TriageResultCard from './TriageResultCard';
import { useTriageChat } from './useTriageChat';

const suggestions = [
  'I have a scholarship problem, the amount is not credited',
  "I can't download my hall ticket and the exam is tomorrow",
  'Where is the Examination Cell? How do I reach it?',
  'The wifi in my hostel room is not working',
  'I need to renew my campus shuttle bus pass for Monday',
  'Check the status of my requests',
];

interface Props {
  selectedBuildingId?: string | null;
  selectedBuildingName?: string | null;
  initialPrompt?: string | null;
  onNavigateMap?: (target: { deptId?: string; buildingId?: string; fromId?: string }) => void;
  compact?: boolean;
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={idx}>{part.slice(2, -2)}</strong>
      : <span key={idx}>{part}</span>,
  );
}

export default function ChatPanel({
  selectedBuildingId,
  selectedBuildingName,
  initialPrompt,
  onNavigateMap,
  compact = false,
}: Props) {
  const toast = useToast();
  const { messages, typing, submitting, send, submit, clearHistory, awaitingClarification } = useTriageChat(
    (id) => toast(`Request ${id} submitted`),
    { selectedBuildingId },
  );
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const sentInitialRef = useRef<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, typing]);

  useEffect(() => {
    if (initialPrompt && sentInitialRef.current !== initialPrompt) {
      sentInitialRef.current = initialPrompt;
      void send(initialPrompt);
    }
  }, [initialPrompt, send]);

  const originalFor = (i: number) => {
    const msg = messages[i];
    if (msg?.clarifyingContext) return msg.clarifyingContext;
    return [...messages.slice(0, i)].reverse().find((m) => m.role === 'student')?.text ?? '';
  };

  const go = (t: string) => {
    if (!t.trim()) return;
    setDraft('');
    void send(t);
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch { /* ignore */ }
  };

  // Voice input when browser SpeechRecognition API is available
  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const toggleVoice = () => {
    if (!speechSupported || listening) return;
    const SR = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = 'en-US';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <section className={`chat${compact ? ' chat-compact' : ''}`}>
      <div className="chat-header">
        <div className="chat-agent-id">
          <span className="agent-avatar"><IconSparkles /></span>
          <div>
            <strong>CampusAssist AI Agent</strong>
            <small className="agent-status">
              <i className="dot-online" /> Tool-enabled · {selectedBuildingName ? `Context: ${selectedBuildingName}` : 'Ready'}
            </small>
          </div>
        </div>
        {messages.length > 1 && (
          <button type="button" className="secondary sm" onClick={clearHistory} title="Clear conversation">
            <IconRefresh /> Clear chat
          </button>
        )}
      </div>

      <div className="chat-scroll">
        {messages.map((m, i) => (
          <div key={m.id} className={`msg ${m.role}`}>
            {m.role === 'assistant' && m.toolsUsed && m.toolsUsed.length > 0 && (
              <div className="tool-trace">
                {m.toolsUsed.map((t) => <span key={t} className="tool-chip">{t}</span>)}
              </div>
            )}
            <div className="bubble">
              <span>{renderFormattedText(m.text)}</span>
              {m.role === 'assistant' && m.id !== 'welcome' && (
                <button
                  type="button"
                  className="copy-msg-btn"
                  onClick={() => void copyText(m.id, m.text)}
                  aria-label="Copy response"
                >
                  {copiedId === m.id ? <><IconCheck /> Copied</> : 'Copy'}
                </button>
              )}
            </div>
            {m.actionCard && <AgentActionCard card={m.actionCard} onNavigateMap={onNavigateMap} />}
            {m.triage && (
              <TriageResultCard
                triage={m.triage}
                requestId={m.submittedRequestId}
                submitting={submitting === m.id}
                onSubmit={() => submit(m.id, originalFor(i), m.triage!)}
                onClarifyOption={(reply) => go(reply)}
                onNavigateMap={onNavigateMap}
              />
            )}
          </div>
        ))}
        {typing && (
          <div className="msg assistant">
            <div className="bubble typing" aria-label="Assistant is typing"><i /><i /><i /></div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {messages.length <= 1 && (
        <div className="suggestions">
          {suggestions.map((s) => <button key={s} type="button" onClick={() => go(s)}>{s}</button>)}
        </div>
      )}

      <form className="composer" onSubmit={(e) => { e.preventDefault(); go(draft); }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={awaitingClarification ? 'Add clarifying details…' : 'Describe your issue…'}
          aria-label="Describe your issue"
        />
        {speechSupported && (
          <button
            type="button"
            className={`secondary sm${listening ? ' on' : ''}`}
            onClick={toggleVoice}
            aria-label="Voice input"
          >
            {listening ? 'Listening…' : 'Mic'}
          </button>
        )}
        <button className="primary icon" type="submit" disabled={!draft.trim() || typing} aria-label="Send">
          <IconSend />
        </button>
      </form>
    </section>
  );
}
