import { useEffect, useRef, useState } from 'react';
import type { OfflineWebSiteEntry } from '../data/offlineWebSites';
import { TIMING, type RoundPhase } from '../game/rules';

interface WebRoundViewProps {
  site: OfflineWebSiteEntry;
  phase: RoundPhase;
  paused?: boolean;
  onContentVisible: () => void;
  onBrokenMedia: () => void;
}

/**
 * Renders live external websites directly inside our sandboxed timed viewport,
 * falling back cleanly to the local HTML mirror if offline or blocked.
 */
export function WebRoundView({
  site,
  phase,
  paused = false,
  onContentVisible,
  onBrokenMedia,
}: WebRoundViewProps) {
  const initialSrc = site.liveUrl ?? site.file;
  const [activeSrc, setActiveSrc] = useState(initialSrc);
  const [loaded, setLoaded] = useState(false);

  const loadedRef = useRef(false);
  const brokenFiredRef = useRef(false);
  const onVisibleRef = useRef(onContentVisible);
  const onBrokenRef = useRef(onBrokenMedia);
  onVisibleRef.current = onContentVisible;
  onBrokenRef.current = onBrokenMedia;

  useEffect(() => {
    setActiveSrc(site.liveUrl ?? site.file);
    setLoaded(false);
    loadedRef.current = false;
    brokenFiredRef.current = false;
  }, [site.id, site.liveUrl, site.file]);

  // 3s load timeout: fall back from remote live URL to local mirror once, or skip round cleanly
  useEffect(() => {
    if (phase !== 'ready' || paused || loaded) return;
    const id = window.setTimeout(() => {
      if (loadedRef.current || brokenFiredRef.current) return;
      if (activeSrc !== site.file) {
        setActiveSrc(site.file);
      } else {
        brokenFiredRef.current = true;
        onBrokenRef.current();
      }
    }, TIMING.loadTimeoutMs);
    return () => window.clearTimeout(id);
  }, [phase, paused, loaded, activeSrc, site.file]);

  const isExternal = activeSrc.startsWith('https://');
  const sandboxAttr = isExternal
    ? 'allow-scripts allow-same-origin allow-forms'
    : 'allow-scripts';

  return (
    <iframe
      key={`${site.id}-${isExternal ? 'live' : 'local'}`}
      data-testid="web-site-iframe"
      src={activeSrc}
      title="Website challenge viewport"
      sandbox={sandboxAttr}
      referrerPolicy="no-referrer"
      onLoad={() => {
        if (!loadedRef.current) {
          loadedRef.current = true;
          setLoaded(true);
          onVisibleRef.current();
        }
      }}
      onError={() => {
        if (activeSrc !== site.file) {
          setActiveSrc(site.file);
          return;
        }
        if (!brokenFiredRef.current) {
          brokenFiredRef.current = true;
          onBrokenRef.current();
        }
      }}
      className="h-full w-full border-0 bg-[#ffffff]"
    />
  );
}
