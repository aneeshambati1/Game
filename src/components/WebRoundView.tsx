import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Timer } from 'lucide-react';
import type { OfflineWebSiteEntry } from '../data/offlineWebSites';
import type { RoundPhase } from '../game/rules';

type WebStage = 'intro' | 'browsing' | 'guess';

interface WebRoundViewProps {
  site: OfflineWebSiteEntry;
  phase: RoundPhase;
  onContentVisible: () => void;
}

const INSPECTION_MS = 60_000;

export function WebRoundView({ site, phase, onContentVisible }: WebRoundViewProps) {
  const [stage, setStage] = useState<WebStage>('intro');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [manualCloseNeeded, setManualCloseNeeded] = useState(false);
  const openedTabRef = useRef<Window | null>(null);
  const deadlineRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const visibleRef = useRef(onContentVisible);
  visibleRef.current = onContentVisible;

  const finishInspection = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    let needsManualClose = false;
    const opened = openedTabRef.current;
    if (opened) {
      try {
        if (!opened.closed) opened.close();
        needsManualClose = !opened.closed;
      } catch {
        needsManualClose = true;
      }
    } else {
      needsManualClose = true;
    }

    setManualCloseNeeded(needsManualClose);
    setSecondsLeft(0);
    setStage('guess');
    try { window.focus(); } catch { /* Browser may not allow tab focus changes. */ }
    visibleRef.current();
  }, []);

  const beginInspection = useCallback((opened: Window | null) => {
    if (stage !== 'intro' || phase !== 'ready') return;
    openedTabRef.current = opened;
    deadlineRef.current = Date.now() + INSPECTION_MS;
    finishedRef.current = false;
    setSecondsLeft(60);
    setStage('browsing');
  }, [stage, phase]);

  const openSite = useCallback(() => {
    if (stage !== 'intro' || phase !== 'ready') return;
    const opened = window.open(site.liveUrl, '_blank');
    if (!opened) {
      setPopupBlocked(true);
      return;
    }
    // Keep the reference so we can close only this tab; sever the site's access to this game tab.
    try { opened.opener = null; } catch { /* Cross-browser best effort. */ }
    beginInspection(opened);
  }, [beginInspection, phase, site.liveUrl, stage]);

  useEffect(() => {
    if (stage !== 'browsing') return;

    const updateCountdown = () => {
      const deadline = deadlineRef.current;
      if (!deadline) return;
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) finishInspection();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') updateCountdown();
    };

    updateCountdown();
    const interval = window.setInterval(updateCountdown, 200);
    window.addEventListener('focus', updateCountdown);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', updateCountdown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [finishInspection, stage]);

  useEffect(() => () => {
    // Close only the WindowProxy opened by this component, never the current game tab.
    try {
      const opened = openedTabRef.current;
      if (opened && !opened.closed) opened.close();
    } catch {
      // If a browser refuses, the external page remains user-controlled.
    }
  }, []);

  return (
    <section data-testid="web-site-round" className="w-full max-w-[420px] border-2 border-[#EDE6D6] bg-[#141612] shadow-[0_18px_40px_rgba(0,0,0,0.68)]">
      <div className="border-b border-[#2A2D24] bg-[#0E0F0C] px-4 py-3 text-center">
        <p className="font-mono text-[9px] tracking-[0.18em] text-[#A49E90]">LIVE WEBSITE FIELD TEST</p>
        <h2 className="mt-1 font-display text-xl font-extrabold text-[#EDE6D6]">LIVE WEBSITE CHALLENGE</h2>
        <p className="mt-1 font-mono text-[10px] text-[#A49E90]">Inspect a live page. Its identity and source are hidden until your guess.</p>
      </div>

      {stage === 'intro' && (
        <div className="flex flex-col items-center gap-4 px-5 py-7 text-center">
          <div className="flex h-16 w-16 items-center justify-center border border-[#FFD400]/50 bg-[#FFD400]/10 text-[#FFD400]">
            <ExternalLink className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#EDE6D6]">60 seconds. One real website.</h3>
            <p className="mt-2 font-mono text-[11px] leading-relaxed text-[#B8B2A3]">
              Open the page in a new tab. Explore its imagery, layout, details and interactions. Return here before the inspection clock ends.
            </p>
          </div>
          <button
            type="button"
            onClick={openSite}
            disabled={phase !== 'ready'}
            className="w-full border-2 border-[#FFD400] bg-[#FFD400] px-4 py-3 font-display text-sm font-extrabold tracking-[0.12em] text-[#0E0F0C] disabled:opacity-50"
          >
            OPEN WEBSITE IN NEW TAB
          </button>
          {popupBlocked && (
            <div className="w-full border border-[#6C685C] bg-[#20231D] p-3">
              <p className="font-mono text-[10px] leading-relaxed text-[#EDE6D6]">
                Your browser blocked the automatic tab. Use this link instead; the inspection clock starts when you tap it. You may need to close that tab yourself.
              </p>
              <a
                href={site.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => beginInspection(null)}
                className="mt-3 inline-flex min-h-11 w-full items-center justify-center border border-[#FFD400] px-3 font-display text-xs font-bold tracking-wide text-[#FFD400]"
              >
                OPEN SITE MANUALLY <ExternalLink className="ml-2 h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      )}

      {stage === 'browsing' && (
        <div className="flex flex-col items-center gap-3 px-5 py-7 text-center">
          <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#A49E90]">
            <Timer className="h-4 w-4 text-[#FFD400]" /> INSPECTION IN PROGRESS
          </div>
          <div className="font-display text-6xl font-black tabular-nums text-[#FFD400]" aria-live="off">{secondsLeft}</div>
          <p className="font-mono text-xs tracking-widest text-[#EDE6D6]">SECONDS LEFT</p>
          <p className="max-w-[300px] font-mono text-[10px] leading-relaxed text-[#A49E90]">
            Your other tab is open. You can answer whenever you are ready; there is no need to wait for the inspection clock to reach zero.
          </p>
          <button
            type="button"
            onClick={finishInspection}
            disabled={phase !== 'ready'}
            className="min-h-12 w-full border-2 border-[#FFD400] bg-[#FFD400] px-4 py-3 font-display text-sm font-extrabold tracking-[0.1em] text-[#0E0F0C] disabled:opacity-50"
          >
            I'M READY — SHOW ANSWERS NOW
          </button>
          <p className="font-mono text-[9px] text-[#777366]">The inspection also ends automatically when the countdown reaches zero.</p>
        </div>
      )}

      {stage === 'guess' && (
        <div className="flex flex-col items-center gap-3 px-5 py-7 text-center">
          <div className="font-display text-lg font-extrabold tracking-wide text-[#FFD400]">INSPECTION COMPLETE</div>
          <p className="font-mono text-xs leading-relaxed text-[#EDE6D6]">
            Is this website AI-generated or human-made? Lock in your answer within 10 seconds.
          </p>
          {manualCloseNeeded && (
            <p className="border border-[#8F6E28] bg-[#342B19] p-2.5 font-mono text-[10px] leading-relaxed text-[#F2D89B]">
              This browser would not allow the game to close the external tab. Please close that tab manually; your 10-second answer timer has started.
            </p>
          )}
          <p className="font-mono text-[9px] tracking-wide text-[#777366]">The answer buttons are below this card.</p>
        </div>
      )}
    </section>
  );
}
