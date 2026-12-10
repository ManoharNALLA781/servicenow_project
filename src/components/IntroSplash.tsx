import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const SPLASH_KEY = 'campus-assist.apple-intro';

export default function IntroSplash() {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState(() => {
    const meta = import.meta as unknown as { env?: { MODE?: string } };
    if (meta.env?.MODE === 'test') return false;
    try {
      return !window.sessionStorage?.getItem(SPLASH_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!visible) return;
    try { window.sessionStorage?.setItem(SPLASH_KEY, '1'); } catch { /* ignore */ }
    const ms = prefersReduced ? 120 : 520;
    const t = window.setTimeout(() => setVisible(false), ms);
    return () => window.clearTimeout(t);
  }, [visible, prefersReduced]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="intro-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
          aria-label="Loading Student Support Intelligence"
        >
          <motion.div
            className="intro-core"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="intro-symbol" aria-hidden="true">
              <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
                <circle cx="32" cy="32" r="24" stroke="#E5E5EA" strokeWidth="2" />
                <path d="M32 8a24 24 0 0 1 24 24" stroke="#0071E3" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="32" cy="32" r="6" fill="#0071E3" />
              </svg>
            </div>
            <div className="intro-title">CampusAssist</div>
            <div className="intro-sub">Connecting students to the right support.</div>
          </motion.div>
          <button type="button" className="intro-skip" onClick={() => setVisible(false)}>
            Skip
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
