import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCampus } from '../../contexts/CampusContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { currentStudent } from '../../data/session';
import { runCampusAgent } from '../../services/agent/agent';
import { requestRepository } from '../../services/requests/repository';
import type { ChatMessage, TriageResult } from '../../types';

const uid = () => Math.random().toString(36).slice(2);
const welcome: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: "Hi! I'm CampusAssist AI Agent. Describe a problem, ask where any department or building is located, check your request status, or ask about campus services.",
};

function storageKeyFor(userId?: string) {
  return `campus-assist.chat.v2.${userId || 'guest'}`;
}

function isTestMode() {
  const meta = import.meta as unknown as { env?: { MODE?: string } };
  return meta.env?.MODE === 'test';
}

export function useTriageChat(
  onSubmitted?: (id: string) => void,
  options?: { selectedBuildingId?: string | null },
) {
  const { user } = useAuth();
  const { buildings } = useCampus();
  const { refresh: refreshNotifications } = useNotifications();
  const key = storageKeyFor(user?.id);

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (isTestMode()) return [welcome];
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { /* ignore */ }
    return [welcome];
  });
  const [typing, setTyping] = useState(false);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [pendingContext, setPendingContext] = useState<string | null>(null);

  useEffect(() => {
    if (isTestMode()) return;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          return;
        }
      }
      setMessages([welcome]);
    } catch {
      setMessages([welcome]);
    }
  }, [key]);

  useEffect(() => {
    if (isTestMode()) return;
    try {
      localStorage.setItem(key, JSON.stringify(messages.slice(-30)));
    } catch { /* ignore */ }
  }, [key, messages]);

  const send = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean || typing) return;
    setMessages((m) => [...m, { id: uid(), role: 'student', text: clean, createdAt: new Date().toISOString() }]);
    setTyping(true);
    try {
      const combined = pendingContext ? `${pendingContext}. ${clean}` : clean;
      if (!isTestMode()) {
        await new Promise((r) => setTimeout(r, 260));
      }
      const res = await runCampusAgent(combined, {
        user,
        buildings,
        selectedBuildingId: options?.selectedBuildingId,
        defaultStartBuildingId: 'main-gate',
      });
      if (res.triage?.needsClarification && !pendingContext) {
        setPendingContext(clean);
      } else {
        setPendingContext(null);
      }
      setMessages((m) => [
        ...m,
        {
          id: uid(),
          role: 'assistant',
          text: res.reply,
          triage: res.triage,
          toolsUsed: res.toolsUsed,
          actionCard: res.actionCard,
          clarifyingContext: res.clarifyingContext ?? combined,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          id: uid(),
          role: 'assistant',
          text: 'Sorry, I encountered an issue processing that request. Please try again or contact the Student Affairs Help Desk.',
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setTyping(false);
    }
  }, [buildings, options?.selectedBuildingId, pendingContext, typing, user]);

  const submit = useCallback(async (messageId: string, original: string, triage: TriageResult) => {
    setSubmitting(messageId);
    try {
      const studentName = user?.name || currentStudent.name;
      const req = await requestRepository.create({ studentName, message: original, triage });
      setMessages((m) => m.map((x) => (x.id === messageId ? { ...x, submittedRequestId: req.id } : x)));
      setPendingContext(null);
      void refreshNotifications();
      onSubmitted?.(req.id);
    } finally {
      setSubmitting(null);
    }
  }, [onSubmitted, refreshNotifications, user?.name]);

  const clearHistory = useCallback(() => {
    setMessages([welcome]);
    setPendingContext(null);
    if (!isTestMode()) {
      try { localStorage.removeItem(key); } catch { /* ignore */ }
    }
  }, [key]);

  return { messages, typing, submitting, send, submit, clearHistory, awaitingClarification: Boolean(pendingContext) };
}
