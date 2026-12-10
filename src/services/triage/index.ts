import { classifyText } from './engine';
import type { TriageResult } from '../../types';
import type { TriageProvider } from './types';

export const localRulesProvider: TriageProvider = {
  name: 'local-rules-v2 (Local Fallback)',
  async classify(message) {
    await new Promise((r) => setTimeout(r, 350)); // brief simulated analysis latency
    return classifyText(message);
  },
};

/** Active provider. Calls backend /api/triage when running in browser, falls back cleanly to localRulesProvider in unit tests or offline mode. */
export const backendAwareTriageProvider: TriageProvider = {
  name: 'api-triage-with-local-fallback',
  async classify(message): Promise<TriageResult> {
    if (typeof window !== 'undefined' && typeof fetch === 'function' && window.location?.origin && !window.location.origin.startsWith('null')) {
      try {
        const token = window.localStorage?.getItem('campus-triage.token');
        const res = await fetch('/api/triage', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ message }),
        });
        if (res.ok) return (await res.json()) as TriageResult;
      } catch {
        // fallback cleanly to local rules engine
      }
    }
    return localRulesProvider.classify(message);
  },
};

export const triageProvider: TriageProvider = backendAwareTriageProvider;
