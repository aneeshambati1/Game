import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ArrowRight, Bell, Check, ExternalLink, ShieldCheck, Upload, User as UserIcon, Volume2, VolumeX, X } from 'lucide-react';
import rawPhotoRoom from './data/photo-room.json';
import runtimeMedia from './data/runtime-media.json';
import { WIKI_ARTICLES } from './data/wikiArticles';
import { OFFLINE_WEB_SITES } from './data/offlineWebSites';
import { VOICE_CLIPS } from './data/voiceClips';
import { CHAT_SAMPLES } from './data/chatSamples';
import { FORGER_RIGHT_LINES, FORGER_WRONG_LINES } from './data/forgerLines';
import { STRINGS } from './data/strings';
import type { DrawerTab } from './components/CommunityDrawer';
const BlindReviewView = lazy(() => import('./components/BlindReviewView').then((m) => ({ default: m.BlindReviewView })));
const CaseFileView = lazy(() => import('./components/CaseFileView').then((m) => ({ default: m.CaseFileView })));
const CommunityDrawer = lazy(() => import('./components/CommunityDrawer').then((m) => ({ default: m.CommunityDrawer })));
import { ChatLabView } from './components/ChatLabView';
import { CommunityRoundView } from './components/CommunityRoundView';
import { EvidenceCard } from './components/EvidenceCard';
import { ForgerFace, type FaceMood } from './components/ForgerFace';
import { ImmersiveRoundFrame } from './components/ImmersiveRoundFrame';
import { LivesDisplay } from './components/LivesDisplay';
import { ShowdownView } from './components/ShowdownView';
import { SureButtonBar } from './components/SureButtonBar';
import { VoiceRoundView } from './components/VoiceRoundView';
import { WebRoundView } from './components/WebRoundView';
import { deskAudio } from './game/audio';
import {
  formatRealPhotoFact,
  pickAdaptiveUnseen,
  pickUnseenFromPool,
  type ArenaRound,
  type CommunityRoundItem,
  type RoundOutcome,
} from './game/arenaTypes';
import {
  MODE_LABELS,
  buildBlindSpotInsight,
  getPsychHint,
  getTargetDifficulty,
  loadPsychProfile,
  pickNonRepeatingLine,
  recordRoundOutcome,
  savePsychProfile,
  selectNextMode,
  type PlayerPsychProfile,
  type RoundMode,
} from './game/director';
import { buildPlayablePhotoPool, loadReviewDecisions, type ReviewSourceItem } from './game/review';
import { isEligibleAiPhoto, isEligibleRealPhoto } from './game/photoSourcePolicy';
import {
  balanceBinaryPhotoPool,
  getAdaptiveTargetDifficulty,
  getGamePlayStyle,
  loadAdaptiveProfile,
  pickMatchedShowdownPair,
  pickScoredUnseen,
  recordAdaptiveAnswer,
  saveAdaptiveProfile,
  type AdaptivePlayerProfile,
} from './game/adaptive';
import { calculateAiImpact, type AiImpactAnswer, type AiImpactCategory } from './game/aiImpact';
import {
  GAME_CONFIG,
  TIMING,
  isOneFromBest,
  isRoundComplete,
  type GuessChoice,
  type RoundPhase,
} from './game/rules';
import {
  getRankInfo,
  loadBestScore,
  loadDeviceHistory,
  saveBestScore,
  saveDeviceHistory,
  type DeviceHistory,
} from './game/storage';
import { auth, googleProvider } from './lib/firebase';
import {
  ensureUserProfile,
  fetchPublicSubmissions,
  fetchSubmissionMedia,
  subscribeOwnerNotifications,
  type NotificationRecord,
} from './lib/community';

const AVAILABLE_PHOTO_FILES = new Set(runtimeMedia.photoFiles);
const AVAILABLE_VOICE_FILES = new Set(runtimeMedia.voiceFiles);
const RAW_PHOTO_ITEMS = rawPhotoRoom as ReviewSourceItem[];
const AI_PHOTOS = RAW_PHOTO_ITEMS.filter((item) => isEligibleAiPhoto(item, AVAILABLE_PHOTO_FILES));
const REAL_PHOTOS = RAW_PHOTO_ITEMS.filter((item) => isEligibleRealPhoto(item, AVAILABLE_PHOTO_FILES));
const ALL_PHOTOS = [...REAL_PHOTOS, ...AI_PHOTOS];
const AVAILABLE_VOICE_CLIPS = VOICE_CLIPS.filter((clip) => AVAILABLE_VOICE_FILES.has(clip.file));

function getRoundAdaptiveMeta(round: ArenaRound): { type: string; subject: string | null; itemId: string | null } {
  switch (round.mode) {
    case 'photo': return { type: 'photo', subject: round.item.subject, itemId: round.item.id };
    case 'showdown': return { type: 'showdown', subject: round.left.subject || round.right.subject, itemId: round.left.id + ':' + round.right.id };
    case 'voice': return { type: 'voice', subject: 'voice', itemId: round.clip.id };
    case 'web': return { type: 'website', subject: 'websites', itemId: round.site.id };
    case 'wiki': return { type: 'wiki', subject: 'wiki', itemId: round.article.id };
    case 'chat': return { type: 'chat', subject: 'chat', itemId: round.chat.id };
    case 'community': return { type: round.submission.kind, subject: round.submission.kind, itemId: round.submission.id };
  }
}

type ModeRunStats = Record<RoundMode, { attempts: number; correct: number; totalMs: number }>;

function createEmptyRunStats(): ModeRunStats {
  return {
    photo: { attempts: 0, correct: 0, totalMs: 0 },
    voice: { attempts: 0, correct: 0, totalMs: 0 },
    showdown: { attempts: 0, correct: 0, totalMs: 0 },
    web: { attempts: 0, correct: 0, totalMs: 0 },
    wiki: { attempts: 0, correct: 0, totalMs: 0 },
    chat: { attempts: 0, correct: 0, totalMs: 0 },
    community: { attempts: 0, correct: 0, totalMs: 0 },
  };
}

function getImpactCategory(round: ArenaRound): AiImpactCategory {
  if (round.mode === 'photo' || round.mode === 'showdown') return 'photo';
  if (round.mode === 'voice') return 'voice';
  if (round.mode === 'web') return 'website';
  if (round.mode === 'wiki' || round.mode === 'chat') return 'article';
  if (round.submission.kind === 'photo') return 'photo';
  if (round.submission.kind === 'website') return 'website';
  return 'article';
}

/** Subtle desk-lamp tint shift at streaks 3, 5, 10, 20. */
function getDeskLampClass(streak: number): string {
  if (streak >= 20) return 'bg-[#0C1010]';
  if (streak >= 10) return 'bg-[#0E110E]';
  if (streak >= 5) return 'bg-[#10100C]';
  if (streak >= 3) return 'bg-[#0F100C]';
  return 'bg-[#0E0F0C]';
}

export default function App() {
  const [reviewOpen, setReviewOpen] = useState(
    () =>
      new URLSearchParams(window.location.search).get('review') === '1',
  );
  const [muted, setMuted] = useState(() => deskAudio.isMuted());
  const [privacyOpen, setPrivacyOpen] = useState(false);

  // Firebase Auth, Community Drawer & Notifications
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('submit');
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState(false);
  const [toastAlert, setToastAlert] = useState<NotificationRecord | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const communityPoolRef = useRef<CommunityRoundItem[]>([]);
  const deviceHistoryRef = useRef<DeviceHistory>(loadDeviceHistory());
  const usedCommunityRef = useRef<Set<string>>(new Set(deviceHistoryRef.current.seenCommunity));

  const [phase, setPhase] = useState<RoundPhase>('ready');
  const [roundNumber, setRoundNumber] = useState(1);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [wrongStreak, setWrongStreak] = useState(0);
  const [best, setBest] = useState(() => loadBestScore());
  const [lives, setLives] = useState<number>(GAME_CONFIG.maxLives);
  const [itemsSeen, setItemsSeen] = useState(0);
  const [runHadNewBest, setRunHadNewBest] = useState(false);
  const [isAutoAdvancing, setIsAutoAdvancing] = useState(false);
  const [contentVisible, setContentVisible] = useState(false);
  const [lifetimeStats, setLifetimeStats] = useState(() => ({
    attempts: deviceHistoryRef.current.lifetimeAttempts,
    correct: deviceHistoryRef.current.lifetimeCorrect,
  }));

  const [outcome, setOutcome] = useState<RoundOutcome | null>(null);
  const [pickedSide, setPickedSide] = useState<'left' | 'right' | null>(null);
  const [forgerNote, setForgerNote] = useState<string>(STRINGS.openingNote);
  const [showNote, setShowNote] = useState(true);
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(15);
  const [foolerInfo, setFoolerInfo] = useState<{
    label: string | null;
    stamp: string | null;
    image: string | null;
  }>({ label: null, stamp: null, image: null });
  const [runStats, setRunStats] = useState<ModeRunStats>(() => createEmptyRunStats());
  const [aiImpactAnswers, setAiImpactAnswers] = useState<AiImpactAnswer[]>([]);
  const [sureSelected, setSureSelected] = useState(false);
  const [sureStats, setSureStats] = useState<{ attempts: number; correct: number }>({
    attempts: 0,
    correct: 0,
  });
  const [poolNotice, setPoolNotice] = useState<string | null>(null);
  const [swapNotice, setSwapNotice] = useState<string | null>(null);
  const [wikiImgFailed, setWikiImgFailed] = useState(false);

  const psychRef = useRef<PlayerPsychProfile>(loadPsychProfile());
  const adaptiveRef = useRef<AdaptivePlayerProfile>(loadAdaptiveProfile());
  const usedPhotosRef = useRef<Set<string>>(new Set(deviceHistoryRef.current.seenPhotos));
  const usedVoiceRef = useRef<Set<string>>(new Set(deviceHistoryRef.current.seenVoice));
  const usedWikiRef = useRef<Set<string>>(new Set(deviceHistoryRef.current.seenWiki));
  const usedSitesRef = useRef<Set<string>>(new Set(deviceHistoryRef.current.seenSites));
  const usedChatsRef = useRef<Set<string>>(new Set(deviceHistoryRef.current.seenChats));
  const usedRightLinesRef = useRef<Set<number>>(new Set());
  const usedWrongLinesRef = useRef<Set<number>>(new Set());
  const upcomingQueueRef = useRef<ArenaRound[]>([]);
  const roundStartRef = useRef<number>(performance.now());
  const remainingSecRef = useRef<number | null>(15);
  const lastTickSecRef = useRef<number | null>(null);

  const persistDeviceHistory = useCallback((extra?: { attemptsDelta?: number; correctDelta?: number; roundsDelta?: number }) => {
    const h = deviceHistoryRef.current;
    h.seenPhotos = Array.from(usedPhotosRef.current);
    h.seenVoice = Array.from(usedVoiceRef.current);
    h.seenWiki = Array.from(usedWikiRef.current);
    h.seenSites = Array.from(usedSitesRef.current);
    h.seenChats = Array.from(usedChatsRef.current);
    h.seenCommunity = Array.from(usedCommunityRef.current);
    if (extra?.attemptsDelta) h.lifetimeAttempts += extra.attemptsDelta;
    if (extra?.correctDelta) h.lifetimeCorrect += extra.correctDelta;
    if (extra?.roundsDelta) h.lifetimeRounds += extra.roundsDelta;
    saveDeviceHistory(h);
    if (extra?.attemptsDelta || extra?.correctDelta) {
      setLifetimeStats({ attempts: h.lifetimeAttempts, correct: h.lifetimeCorrect });
    }
  }, []);

  const scanTimerRef = useRef<number | null>(null);
  const noteTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (noteTimerRef.current !== null) {
      window.clearTimeout(noteTimerRef.current);
      noteTimerRef.current = null;
    }
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    setIsAutoAdvancing(false);
  }, []);

  const refreshCommunityPool = useCallback(async (forceRequeue = false) => {
    try {
      const hadItems = communityPoolRef.current.length > 0;
      const items = (await fetchPublicSubmissions(25)).filter(
        (item) =>
          (item.kind === 'photo' && item.hasMedia) ||
          (item.kind === 'wikipedia' && Boolean(item.hasMedia || item.mediaUrl)),
      );
      communityPoolRef.current = items;
      if (forceRequeue || (!hadItems && items.length > 0)) {
        upcomingQueueRef.current = [];
      }
    } catch {
      // Quietly continue with core rounds if network/rules fail momentarily
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void ensureUserProfile(nextUser)
          .then((enabled) => setBrowserNotifEnabled(enabled))
          .catch(() => {});
      } else {
        setNotifications([]);
        setBrowserNotifEnabled(false);
        seenNotifIdsRef.current.clear();
      }
    });
    return unsub;
  }, []);

  // Owner notifications real-time subscription (gated on authReady + uid)
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    let initialLoad = true;
    const unsub = subscribeOwnerNotifications(uid, (items) => {
      setNotifications(items);
      if (initialLoad) {
        for (const n of items) seenNotifIdsRef.current.add(n.id);
        initialLoad = false;
        return;
      }
      const newest = items.find((n) => !seenNotifIdsRef.current.has(n.id));
      for (const n of items) seenNotifIdsRef.current.add(n.id);

      if (newest && !newest.read) {
        setToastAlert(newest);
        if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToastAlert(null), 5000);

        // Optional Web Notification API alert when explicitly enabled
        if (
          browserNotifEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            const pct =
              newest.totalGuesses > 0
                ? Math.round((newest.correctGuesses / newest.totalGuesses) * 100)
                : 0;
            new Notification('BEAT THE FORGER — New guess', {
              body: `Someone guessed ${newest.wasCorrect ? 'RIGHT' : 'WRONG'} on "${newest.submissionTitle}" (${newest.correctGuesses}/${newest.totalGuesses}, ${pct}%).`,
            });
          } catch {
            // Ignore browser notification errors inside restricted iframes
          }
        }
      }
    });
    return () => {
      unsub();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, [authReady, uid, browserNotifEnabled]);

  // Initial load of public community items
  useEffect(() => {
    void refreshCommunityPool();
  }, [refreshCommunityPool]);

  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      await refreshCommunityPool();
    } catch {
      // Popup closed or blocked
    } finally {
      setAuthBusy(false);
    }
  }, [refreshCommunityPool]);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleBrowserNotifToggle = useCallback(
    async (enable: boolean) => {
      if (!user) return;
      if (enable && typeof Notification !== 'undefined') {
        const perm = await Notification.requestPermission().catch(() => 'denied');
        const granted = perm === 'granted';
        setBrowserNotifEnabled(granted);
        await ensureUserProfile(user, granted);
      } else {
        setBrowserNotifEnabled(false);
        await ensureUserProfile(user, false);
      }
    },
    [user],
  );



  const preloadRoundAssets = useCallback((round: ArenaRound) => {
    if (round.mode === 'photo' && round.item.file) {
      const img = new Image();
      img.src = round.item.file;
    } else if (round.mode === 'voice') {
      void fetch(round.clip.file).catch(() => {});
    } else if (round.mode === 'showdown') {
      if (round.left.file) {
        const leftImg = new Image();
        leftImg.src = round.left.file;
      }
      if (round.right.file) {
        const rightImg = new Image();
        rightImg.src = round.right.file;
      }
    } else if (round.mode === 'wiki') {
      const img = new Image();
      img.src = round.article.imageFile;
    } else if (round.mode === 'community') {
      if (round.submission.hasMedia && !round.submission.mediaDataUrl) {
        const subId = round.submission.id;
        void fetchSubmissionMedia(subId).then((dataUrl) => {
          if (!dataUrl) return;
          const img = new Image();
          img.src = dataUrl;
        });
      } else if (round.submission.mediaUrl) {
        const img = new Image();
        img.src = round.submission.mediaUrl;
      }
    }
  }, []);

  const buildRound = useCallback(
    (nextRoundNum: number, curStreak: number, curLives: number, curWrongStreak = 0): ArenaRound => {
      const hasCommunity = communityPoolRef.current.length > 0;
      const mode = selectNextMode(psychRef.current, {
        roundNumber: nextRoundNum,
        streak: curStreak,
        lives: curLives,
        hasLiveWikiReady: true,
        hasLiveChatReady: true,
        hasCommunityReady: hasCommunity,
      });

      const adaptiveTarget = getAdaptiveTargetDifficulty(adaptiveRef.current, nextRoundNum, curWrongStreak, curStreak);
      const targetDifficulty = adaptiveTarget <= 2 ? 1 : adaptiveTarget === 3 ? 2 : 3;
      const taggedPhotos = buildPlayablePhotoPool(ALL_PHOTOS, loadReviewDecisions());
      const taggedReal = taggedPhotos.filter((item) => !item.isAI);
      const taggedAI = taggedPhotos.filter((item) => item.isAI);
      const balancedPhotos = balanceBinaryPhotoPool(taggedPhotos, nextRoundNum);

      if (mode === 'community' && hasCommunity) {
        const pick = pickUnseenFromPool(communityPoolRef.current, usedCommunityRef.current);
        if (pick.wrapped) setPoolNotice(STRINGS.poolWrappedNote('community uploads'));
        const commLimit =
          pick.item.kind === 'website' || pick.item.kind === 'wikipedia' ? 30 : 15;
        return {
          mode: 'community',
          roundNumber: nextRoundNum,
          submission: { ...pick.item },
          timeLimitSec: commLimit,
        };
      }

      if (mode === 'voice') {
        const pick = pickAdaptiveUnseen(AVAILABLE_VOICE_CLIPS, usedVoiceRef.current, targetDifficulty);
        if (pick.wrapped) setPoolNotice(STRINGS.poolWrappedNote('voice clips'));
        return {
          mode: 'voice',
          roundNumber: nextRoundNum,
          clip: pick.item,
          timeLimitSec: curWrongStreak >= 2 ? Math.max(8, Math.round((Math.ceil(pick.item.durationSec) + 10) * 0.75)) : Math.ceil(pick.item.durationSec) + 10,
        };
      }

      if (mode === 'showdown' && taggedReal.length > 0 && taggedAI.length > 0) {
        const pair = pickMatchedShowdownPair(taggedReal, taggedAI, usedPhotosRef.current, adaptiveTarget, adaptiveRef.current, nextRoundNum);
        if (pair.wrapped) setPoolNotice(STRINGS.poolWrappedNote('photos'));
        const aiOnLeft = Math.random() < 0.5;
        return {
          mode: 'showdown',
          roundNumber: nextRoundNum,
          left: aiOnLeft ? pair.ai : pair.real,
          right: aiOnLeft ? pair.real : pair.ai,
          timeLimitSec: curWrongStreak >= 2 ? 12 : 15,
        };
      }

      if (mode === 'web') {
        const pick = pickAdaptiveUnseen(OFFLINE_WEB_SITES, usedSitesRef.current, targetDifficulty);
        if (pick.wrapped) setPoolNotice(STRINGS.poolWrappedNote('sites'));
        return {
          mode: 'web',
          roundNumber: nextRoundNum,
          site: pick.item,
          timeLimitSec: curWrongStreak >= 2 ? 8 : 10,
        };
      }

      if (mode === 'wiki') {
        const pick = pickAdaptiveUnseen(WIKI_ARTICLES, usedWikiRef.current, targetDifficulty);
        if (pick.wrapped) setPoolNotice(STRINGS.poolWrappedNote('wiki articles'));
        return {
          mode: 'wiki',
          roundNumber: nextRoundNum,
          article: pick.item,
          timeLimitSec: curWrongStreak >= 2 ? 30 : 40,
        };
      }

      if (mode === 'chat') {
        const pick = pickAdaptiveUnseen(CHAT_SAMPLES, usedChatsRef.current, targetDifficulty);
        if (pick.wrapped) setPoolNotice(STRINGS.poolWrappedNote('chats'));
        return {
          mode: 'chat',
          roundNumber: nextRoundNum,
          chat: { ...pick.item, origin: 'curated' },
          timeLimitSec: curWrongStreak >= 2 ? 15 : 20,
        };
      }

      const pick = pickScoredUnseen(balancedPhotos, usedPhotosRef.current, adaptiveTarget, adaptiveRef.current, nextRoundNum);
      if (pick.wrapped) setPoolNotice(STRINGS.poolWrappedNote('photos'));
      return {
        mode: 'photo',
        roundNumber: nextRoundNum,
        item: pick.item,
        timeLimitSec: 15,
      };
    },
    [],
  );

  const ensurePreloadedQueue = useCallback(
    (fromRoundNum: number, curStreak: number, curLives: number, curWrongStreak = 0) => {
      while (upcomingQueueRef.current.length < TIMING.preloadCount) {
        const nextNum = fromRoundNum + upcomingQueueRef.current.length + 1;
        const upcoming = buildRound(nextNum, curStreak, curLives, curWrongStreak);
        upcomingQueueRef.current.push(upcoming);
        preloadRoundAssets(upcoming);
      }
    },
    [buildRound, preloadRoundAssets],
  );

  const [currentRound, setCurrentRound] = useState<ArenaRound>(() => {
    const targetDifficulty = getTargetDifficulty(
      0,
      0,
      deviceHistoryRef.current.lifetimeAttempts,
      deviceHistoryRef.current.lifetimeCorrect,
    );
    const first = pickAdaptiveUnseen(ALL_PHOTOS, usedPhotosRef.current, targetDifficulty).item;
    return {
      mode: 'photo',
      roundNumber: 1,
      item: first,
      timeLimitSec: 15,
    };
  });

  // Lazily load compressed thumbnail blob for community photo rounds
  useEffect(() => {
    if (currentRound.mode !== 'community') return;
    if (!currentRound.submission.hasMedia || currentRound.submission.mediaDataUrl) return;
    const subId = currentRound.submission.id;
    let active = true;
    void fetchSubmissionMedia(subId).then((dataUrl) => {
      if (!active || !dataUrl) return;
      setCurrentRound((prev) =>
        prev.mode === 'community' && prev.submission.id === subId
          ? { ...prev, submission: { ...prev.submission, mediaDataUrl: dataUrl } }
          : prev,
      );
    });
    return () => {
      active = false;
    };
  }, [currentRound]);

  // Preload next 2 upcoming rounds on boot
  useEffect(() => {
    if (currentRound.mode === 'photo' && roundNumber === 1) {
      usedPhotosRef.current.add(currentRound.item.id);
      persistDeviceHistory();
    }
    ensurePreloadedQueue(1, 0, GAME_CONFIG.maxLives, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mirror state to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase === 'gameover' ? 'gameover' : 'playing';
  }, [phase]);

  useEffect(() => clearTimers, [clearTimers]);

  const advanceToNext = useCallback(
    (forceOutcome?: RoundOutcome | null, isSwap = false) => {
      clearTimers();
      const activeOutcome = forceOutcome ?? outcome;
      if (!isSwap && activeOutcome && isRoundComplete(itemsSeen, lives)) {
        persistDeviceHistory({ roundsDelta: 1 });
        setPhase('gameover');
        return;
      }
      const nextNum = roundNumber + 1;
      const queued = upcomingQueueRef.current.shift();
      const nextRound = queued
        ? { ...queued, roundNumber: nextNum }
        : buildRound(nextNum, streak, lives, wrongStreak);
      ensurePreloadedQueue(nextNum, streak, lives, wrongStreak);

      const immediateVisible =
        nextRound.mode === 'wiki' ||
        nextRound.mode === 'chat' ||
        (nextRound.mode === 'community' && nextRound.submission.kind !== 'photo');

      setCurrentRound(nextRound);
      setRoundNumber(nextNum);
      setPickedSide(null);
      setOutcome(null);
      setPhase('ready');
      setShowNote(true);
      setWikiImgFailed(false);
      setContentVisible(immediateVisible);
      setSwapNotice(isSwap ? STRINGS.brokenImageSkipped : null);
      remainingSecRef.current = nextRound.timeLimitSec;
      setTimeLeftSec(nextRound.timeLimitSec);
      lastTickSecRef.current = nextRound.timeLimitSec;
      roundStartRef.current = performance.now();

      if (nextRound.mode === 'voice') {
        setForgerNote('Listen closely. Human or AI voice?');
      } else if (nextRound.mode === 'showdown') {
        setForgerNote('Two prints. Tap the fake.');
      } else if (nextRound.mode === 'web') {
        setForgerNote('Open the live site. You have 60 seconds to inspect.');
      } else if (nextRound.mode === 'wiki') {
        setForgerNote('Human or AI? Look around.');
      } else if (nextRound.mode === 'chat') {
        setForgerNote('Which person is AI? Pick Person 1 or Person 2.');
      } else if (nextRound.mode === 'community') {
        setForgerNote('Community upload. Real or AI?');
      } else {
        setForgerNote(STRINGS.openingNote);
      }
 
    },
    [
      clearTimers,
      outcome,
      itemsSeen,
      lives,
      roundNumber,
      buildRound,
      ensurePreloadedQueue,
      streak,
      wrongStreak,
      persistDeviceHistory,
    ],
  );

  const impactCategory = getImpactCategory(currentRound);

  const commitRoundResult = useCallback(
    (
      wasAI: boolean,
      correct: boolean,
      isSure: boolean,
      timedOut: boolean,
      revealFact: string | null,
      revealUrl: string | null,
      revealUrlLabel: string | null,
      revealTell: string | null,
      foolerMeta: { label: string; stamp: string; image: string | null },
    ) => {
      if (phase !== 'ready') return;
      clearTimers();

      const elapsedMs = performance.now() - roundStartRef.current;
      const finalIsSure = !timedOut && (isSure || sureSelected);
      setAiImpactAnswers((prev) => [
        ...prev,
        {
          category: impactCategory,
          wasAI,
          correct: !timedOut && correct,
          isSure: finalIsSure,
          timedOut,
        },
      ]);
      setSureSelected(false);
      if (!timedOut) {
        deskAudio.unlock();
        deskAudio.playShutter();
        deskAudio.playScanHum();
        try {
          navigator.vibrate?.(TIMING.hapticTapMs);
        } catch {
          // Ignore unsupported vibration API
        }
      }

      const pointsDelta = correct ? (finalIsSure ? 2 : 1) : 0;
      const livesDelta = correct ? 0 : finalIsSure ? 2 : 1;
      const nextScore = score + pointsDelta;
      const nextLives = Math.max(0, lives - livesDelta);
      const nextStreak = correct ? streak + 1 : 0;
      const nextWrongStreak = correct ? 0 : wrongStreak + 1;
      const isNewBest = nextScore > best;
      const nextBest = isNewBest ? nextScore : best;

      // Update adaptive psychology profile behind the scenes
      const updatedProfile = recordRoundOutcome(
        psychRef.current,
        currentRound.mode,
        correct,
        elapsedMs,
        roundNumber,
        finalIsSure,
      );
      psychRef.current = updatedProfile;
      savePsychProfile(updatedProfile);
      persistDeviceHistory({ attemptsDelta: 1, correctDelta: correct ? 1 : 0 });

      const adaptiveMeta = getRoundAdaptiveMeta(currentRound);
      const guessedAnswer = timedOut ? 'timeout' : (correct ? (wasAI ? 'ai' : 'real') : (wasAI ? 'real' : 'ai'));
      adaptiveRef.current = recordAdaptiveAnswer(adaptiveRef.current, {
        answer: guessedAnswer,
        correct: !timedOut && correct,
        responseMs: elapsedMs,
        confident: finalIsSure,
        type: adaptiveMeta.type,
        subject: adaptiveMeta.subject,
        roundNumber,
        itemId: adaptiveMeta.itemId,
      });
      saveAdaptiveProfile(adaptiveRef.current);

      if (finalIsSure) {
        setSureStats((prev) => ({
          attempts: prev.attempts + 1,
          correct: prev.correct + (correct ? 1 : 0),
        }));
      }

      setRunStats((prev) => {
        const cur = prev[currentRound.mode];
        return {
          ...prev,
          [currentRound.mode]: {
            attempts: cur.attempts + 1,
            correct: cur.correct + (correct ? 1 : 0),
            totalMs: cur.totalMs + Math.round(elapsedMs),
          },
        };
      });

      const nextItemsSeen = itemsSeen + 1;
      const endedAfterThis = isRoundComplete(nextItemsSeen, nextLives);

      setScore(nextScore);
      setLives(nextLives);
      setStreak(nextStreak);
      setWrongStreak(nextWrongStreak);
      setItemsSeen(nextItemsSeen);
      setSwapNotice(null);
      if (isNewBest) {
        setBest(nextBest);
        saveBestScore(nextBest);
        setRunHadNewBest(true);
      }
      if (!correct && nextLives === 0) {
        setFoolerInfo(foolerMeta);
      }

      const result: RoundOutcome = {
        mode: currentRound.mode,
        correct,
        wasAI,
        timedOut,
        isSure: finalIsSure,
        pointsDelta,
        livesDelta,
        revealFact,
        revealUrl,
        revealUrlLabel,
        revealTell,
      };
      setOutcome(result);
      setPhase('scanning');
      setShowNote(false);
      setForgerNote(STRINGS.scanningNote);

      // 450ms: rubber stamp slams
      scanTimerRef.current = window.setTimeout(() => {
        setPhase('stamped');
        deskAudio.playStampThud();
        if (correct) deskAudio.playCorrect(nextStreak);
        else deskAudio.playWrong();

        noteTimerRef.current = window.setTimeout(() => {
          setShowNote(true);
          if (timedOut) {
            setForgerNote('Out of time. My point.');
          } else {
            setForgerNote(
              correct
                ? pickNonRepeatingLine(FORGER_RIGHT_LINES, usedRightLinesRef.current)
                : pickNonRepeatingLine(FORGER_WRONG_LINES, usedWrongLinesRef.current),
            );
          }
        }, TIMING.noteDelayMs);

        // Auto-advance only on right answers for quick desk rounds (never auto-close Wiki, Web, Voice, or post-answer attribution links!)
        const holdForDiscovery =
          currentRound.mode === 'wiki' ||
          currentRound.mode === 'web' ||
          currentRound.mode === 'voice' ||
          Boolean(revealUrl);
        const shouldAuto = correct && !holdForDiscovery && !endedAfterThis && !drawerOpen;
        setIsAutoAdvancing(shouldAuto);
        if (shouldAuto) {
          advanceTimerRef.current = window.setTimeout(() => {
            advanceToNext(result);
          }, TIMING.rightAdvanceMs);
        }
      }, TIMING.scanDurationMs);
    },
    [
      phase,
      clearTimers,
      score,
      lives,
      streak,
      wrongStreak,
      best,
      itemsSeen,
      currentRound.mode,
      roundNumber,
      advanceToNext,
      drawerOpen,
      persistDeviceHistory,
      sureSelected,
      impactCategory,
    ],
  );

  // Countdown starts STRICTLY when content is visible and preserves remaining time if drawer opens
  useEffect(() => {
    if (phase !== 'ready' || currentRound.timeLimitSec === null || drawerOpen) return;
    if (!contentVisible) {
      remainingSecRef.current = currentRound.timeLimitSec;
      setTimeLeftSec(currentRound.timeLimitSec);
      lastTickSecRef.current = currentRound.timeLimitSec;
      return;
    }

    const baseRemainingSec = Math.max(0.1, remainingSecRef.current ?? currentRound.timeLimitSec);
    if (Math.abs(baseRemainingSec - currentRound.timeLimitSec) < 0.05) {
      roundStartRef.current = performance.now();
    }
    setTimeLeftSec(baseRemainingSec);
    lastTickSecRef.current = Math.ceil(baseRemainingSec);
    const endAt = performance.now() + baseRemainingSec * 1000;

    const id = window.setInterval(() => {
      const remaining = Math.max(0, (endAt - performance.now()) / 1000);
      remainingSecRef.current = remaining;
      setTimeLeftSec(remaining);
      const ceilSec = Math.ceil(remaining);
      if (ceilSec > 0 && ceilSec <= 4 && ceilSec !== lastTickSecRef.current) {
        lastTickSecRef.current = ceilSec;
        deskAudio.playTick(ceilSec <= 2);
      }
      if (remaining <= 0) {
        window.clearInterval(id);
        const wasAI =
          currentRound.mode === 'showdown'
            ? true
            : currentRound.mode === 'voice'
              ? currentRound.clip.isAI
              : currentRound.mode === 'web'
                ? currentRound.site.isAI
                : currentRound.mode === 'wiki'
                  ? currentRound.article.isAI
                  : currentRound.mode === 'chat'
                    ? currentRound.chat.isAI
                    : currentRound.mode === 'photo'
                      ? currentRound.item.isAI
                      : currentRound.submission.isAI;
        commitRoundResult(
          wasAI,
          false,
          false,
          true,
          null,
          null,
          null,
          'Timed out before locking in a guess.',
          {
            label: `${MODE_LABELS[currentRound.mode]} · ITEM ${String(currentRound.roundNumber).padStart(2, '0')}`,
            stamp: 'TIME OUT',
            image: currentRound.mode === 'photo' ? currentRound.item.file : null,
          },
        );
      }
    }, 100);

    return () => window.clearInterval(id);
  }, [phase, currentRound, contentVisible, commitRoundResult, drawerOpen]);

  const handleBinaryGuess = useCallback(
    (choice: GuessChoice, isSure: boolean) => {
      if (phase !== 'ready' || currentRound.mode === 'showdown' || currentRound.mode === 'chat' || (currentRound.mode === 'web' && !contentVisible)) return;
      const guessedAI = choice === 'ai';

      if (currentRound.mode === 'photo') {
        const it = currentRound.item;
        commitRoundResult(
          it.isAI,
          guessedAI === it.isAI,
          isSure,
          false,
          it.isAI
            ? 'Fully synthetic image · SID-Set research dataset'
            : formatRealPhotoFact(it),
          it.source || 'https://huggingface.co/datasets/saberzl/SID_Set',
          it.isAI ? 'View dataset label and license' : 'View original photograph and license',
          it.isAI
            ? 'This image is labelled fully synthetic in SID-Set (label 1). Manipulated examples were excluded.'
            : `Original photograph by ${it.author} · ${it.license}. Check the Wikimedia Commons source page for full attribution.`,
          {
            label: `PHOTO · ITEM ${String(currentRound.roundNumber).padStart(2, '0')}`,
            stamp: it.isAI ? 'FORGED' : 'REAL',
            image: it.file,
          },
        );
      } else if (currentRound.mode === 'voice') {
        const c = currentRound.clip;
        commitRoundResult(
          c.isAI,
          guessedAI === c.isAI,
          isSure,
          false,
          `${c.credit} (${c.license})`,
          c.sourceUrl,
          c.sourceUrl ? 'Listen to original recording' : null,
          c.tell,
          {
            label: `VOICE · ITEM ${String(currentRound.roundNumber).padStart(2, '0')}`,
            stamp: c.isAI ? 'AI VOICE' : 'HUMAN VOICE',
            image: null,
          },
        );
      } else if (currentRound.mode === 'web') {
        const s = currentRound.site;
        commitRoundResult(
          s.isAI,
          guessedAI === s.isAI,
          isSure,
          false,
          !s.isAI ? `${s.credit} (${s.license})` : s.credit,
          s.sourceUrl,
          s.sourceUrl ? 'View creator authorship evidence' : null,
          s.tell,
          {
            label: `SITE · ${s.title}`,
            stamp: s.isAI ? 'AI SITE' : 'HUMAN SITE',
            image: null,
          },
        );
      } else if (currentRound.mode === 'wiki') {
        const a = currentRound.article;
        commitRoundResult(
          a.isAI,
          guessedAI === a.isAI,
          isSure,
          false,
          !a.isAI ? `${a.credit ?? 'Wikipedia'} (${a.license ?? 'CC BY-SA 3.0'})` : a.credit,
          a.sourceUrl,
          a.sourceUrl
            ? a.isAI
              ? 'Read WikiProject AI Cleanup case'
              : 'View Wikipedia revision'
            : null,
          a.tell,
          {
            label: `WIKI · ${a.title}`,
            stamp: a.isAI ? 'INVENTED' : 'REAL WIKI',
            image: null,
          },
        );
      } else if (currentRound.mode === 'community') {
        const sub = currentRound.submission;
        const wasCorrect = guessedAI === sub.isAI;
        commitRoundResult(
          sub.isAI,
          wasCorrect,
          isSure,
          false,
          `Submitted by ${sub.authorName}`,
          sub.sourceUrl || null,
          sub.sourceUrl ? 'Open source link' : null,
          sub.tell || null,
          {
            label: `PUBLIC · ${sub.title}`,
            stamp: sub.isAI ? 'FORGED / AI' : 'REAL',
            image: sub.mediaDataUrl || sub.mediaUrl || null,
          },
        );
      }
    },
    [phase, currentRound, contentVisible, commitRoundResult],
  );

  const handleChatGuess = useCallback(
    (personNumber: 1 | 2) => {
      if (phase !== 'ready' || currentRound.mode !== 'chat') return;
      const chat = currentRound.chat;
      const selectedSender = personNumber === 1
        ? chat.person1Sender
        : chat.person1Sender === 'A' ? 'B' : 'A';
      const aiPerson = chat.aiSender === chat.person1Sender ? 1 : 2;
      const correct = selectedSender === chat.aiSender;
      commitRoundResult(
        true,
        correct,
        false,
        false,
        `Person ${aiPerson} was the AI participant.`,
        chat.sourceUrl ?? null,
        chat.sourceUrl ? 'Open conversation dataset' : null,
        chat.tell,
        {
          label: `CHAT · ${chat.prompt.slice(0, 28)}`,
          stamp: `PERSON ${aiPerson} IS AI`,
          image: null,
        },
      );
    },
    [phase, currentRound, commitRoundResult],
  );

  const handleShowdownPick = useCallback(
    (side: 'left' | 'right') => {
      if (phase !== 'ready' || currentRound.mode !== 'showdown') return;
      setPickedSide(side);
      const chosen = side === 'left' ? currentRound.left : currentRound.right;
      const realItem = currentRound.left.isAI ? currentRound.right : currentRound.left;
      const correct = chosen.isAI;
      commitRoundResult(
        true,
        correct,
        false,
        false,
        formatRealPhotoFact(realItem),
        null,
        null,
        null,
        {
          label: `2-UP SHOWDOWN · ITEM ${String(currentRound.roundNumber).padStart(2, '0')}`,
          stamp: chosen.isAI ? 'FORGED' : 'PICKED REAL',
          image: chosen.file,
        },
      );
    },
    [phase, currentRound, commitRoundResult],
  );

  const handleRestart = useCallback(() => {
    clearTimers();
    // Persistent unseen pools survive both restarts and browser reloads until exhausted
    upcomingQueueRef.current = [];
    usedRightLinesRef.current.clear();
    usedWrongLinesRef.current.clear();

    const targetDifficulty = getTargetDifficulty(
      0,
      0,
      deviceHistoryRef.current.lifetimeAttempts,
      deviceHistoryRef.current.lifetimeCorrect,
    );
    const pick = pickAdaptiveUnseen(ALL_PHOTOS, usedPhotosRef.current, targetDifficulty);
    persistDeviceHistory();
    setPoolNotice(pick.wrapped ? STRINGS.poolWrappedNote('photos') : null);
    setSwapNotice(null);
    setWikiImgFailed(false);
    setContentVisible(false);
    setCurrentRound({
      mode: 'photo',
      roundNumber: 1,
      item: pick.item,
      timeLimitSec: 15,
    });
    ensurePreloadedQueue(1, 0, GAME_CONFIG.maxLives, 0);
    setPhase('ready');
    setRoundNumber(1);
    setScore(0);
    setStreak(0);
    setWrongStreak(0);
    setLives(GAME_CONFIG.maxLives);
    setItemsSeen(0);
    setRunHadNewBest(false);
    setOutcome(null);
    setPickedSide(null);
    remainingSecRef.current = 15;
    setTimeLeftSec(15);
    setShowNote(true);
    setForgerNote(STRINGS.openingNote);
    setRunStats(createEmptyRunStats());
    setAiImpactAnswers([]);
    setSureSelected(false);
    setSureStats({ attempts: 0, correct: 0 });
    setFoolerInfo({ label: null, stamp: null, image: null });
    roundStartRef.current = performance.now();
    void refreshCommunityPool();
  }, [clearTimers, ensurePreloadedQueue, refreshCommunityPool, persistDeviceHistory]);

  const handleBrokenImage = useCallback(() => {
    advanceToNext(null, true);
  }, [advanceToNext]);

  // Keyboard shortcuts (paused while modal drawer is open)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (drawerOpen || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (phase === 'ready') {
        if (currentRound.mode === 'showdown') {
          if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
            e.preventDefault();
            handleShowdownPick('left');
          } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
            e.preventDefault();
            handleShowdownPick('right');
          }
        } else if (currentRound.mode === 'chat') {
          if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
            e.preventDefault();
            handleChatGuess(1);
          } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
            e.preventDefault();
            handleChatGuess(2);
          }
        } else if (currentRound.mode !== 'web' || contentVisible) {
          if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
            e.preventDefault();
            handleBinaryGuess('ai', false);
          } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
            e.preventDefault();
            handleBinaryGuess('real', false);
          }
        }
      } else if (phase === 'stamped') {
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          advanceToNext();
        }
      } else if (phase === 'gameover') {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          handleRestart();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, phase, currentRound.mode, contentVisible, handleBinaryGuess, handleChatGuess, handleShowdownPick, advanceToNext, handleRestart]);

  const playStyle = getGamePlayStyle(adaptiveRef.current);
  const insight = useMemo(() => ({ ...buildBlindSpotInsight(runStats, sureStats), archetype: playStyle?.label ?? 'Warming Up' }), [runStats, sureStats, playStyle?.label]);
  const aiImpact = useMemo(() => calculateAiImpact(aiImpactAnswers), [aiImpactAnswers]);
  const rankInfo = useMemo(
    () => getRankInfo(lifetimeStats.attempts, lifetimeStats.correct),
    [lifetimeStats.attempts, lifetimeStats.correct],
  );
  const unreadCount = notifications.filter((n) => !n.read).length;
  const psychHint = phase === 'ready' ? getPsychHint(psychRef.current, lives, streak) : null;

  const faceMood: FaceMood =
    phase === 'stamped' && outcome
      ? outcome.correct
        ? streak >= 3
          ? 'streakRight'
          : 'right'
        : wrongStreak >= 3
          ? 'streakWrong'
          : 'wrong'
      : phase === 'ready' && contentVisible && timeLeftSec !== null && timeLeftSec <= 5
        ? 'lowTime'
        : 'waiting';

  const handleContentVisible = useCallback(() => {
    setContentVisible(true);
  }, []);

  const openCommunity = useCallback((tab: DrawerTab) => {
    clearTimers();
    setDrawerTab(tab);
    setDrawerOpen(true);
  }, [clearTimers]);

  if (privacyOpen) {
    return (
      <main className="desk-grain min-h-dvh w-full bg-[#0E0F0C] px-5 py-8 text-[#EDE6D6] sm:px-8" data-testid="privacy-page">
        <div className="mx-auto max-w-[560px]">
          <button type="button" onClick={() => setPrivacyOpen(false)} className="mb-8 flex min-h-[44px] items-center gap-2 font-mono text-xs text-[#B8B2A3] hover:text-[#FFD400]">← BACK TO GAME</button>
          <p className="font-mono text-[10px] tracking-[0.2em] text-[#FFD400]">BEAT THE FORGER / PRIVACY</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold">Your data stays yours.</h1>
          <div className="mt-6 space-y-4 border-y border-[#2A2D24] py-5 font-mono text-xs leading-relaxed text-[#C7C1B2]">
            <p><strong className="text-[#EDE6D6]">On this device:</strong> game answers, response times, confidence taps, round types, subject accuracy, seen items, best score and blind-review tags are stored locally in this browser. They are used only to adapt rounds and display your game style.</p>
            <p><strong className="text-[#EDE6D6]">Not collected:</strong> location, browsing history, battery status, device fingerprint or identity. Local clock information is not sent to the game.</p>
            <p><strong className="text-[#EDE6D6]">Server storage:</strong> this adaptive profile is never sent to our server. Community submissions and sign-in are separate, explicit features; playing a community item does not submit your personal guess.</p>
            <p><strong className="text-[#EDE6D6]">Your control:</strong> delete the local game data below. This does not delete a community submission you previously published or your separate sign-in account.</p>
          </div>
          <button type="button" onClick={() => { setPrivacyOpen(false); setReviewOpen(true); }} className="mt-6 min-h-[44px] w-full border border-[#FFD400] px-4 font-mono text-xs font-bold text-[#FFD400] hover:bg-[#FFD400]/10">OPEN BLIND PHOTO REVIEW</button>
          <button type="button" onClick={() => {
            if (window.confirm('Delete this device’s Beat the Forger scores, history, adaptive profile and blind-review tags?')) {
              for (const key of Object.keys(window.localStorage)) if (key.startsWith('btf_')) window.localStorage.removeItem(key);
              window.location.reload();
            }
          }} className="mt-6 min-h-[48px] w-full border-2 border-[#FF6B5F] px-4 font-mono text-xs font-bold tracking-wide text-[#FF8A80] hover:bg-[#FF6B5F]/10" data-testid="delete-local-data">DELETE LOCAL GAME DATA</button>
        </div>
      </main>
    );
  }

  if (reviewOpen) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-[#0E0F0C] p-6 font-mono text-xs text-[#B8B2A3]">Loading blind review…</div>}>
      <BlindReviewView
        onExit={() => {
          setReviewOpen(false);
          const url = new URL(window.location.href);
          url.searchParams.delete('review');
          window.history.replaceState({}, '', url.pathname + url.search);
        }}
      />
      </Suspense>
    );
  }

  const drawerNode = (
    <Suspense fallback={null}>
    <CommunityDrawer
      open={drawerOpen}
      initialTab={drawerTab}
      user={user}
      authBusy={authBusy}
      notifications={notifications}
      browserNotifEnabled={browserNotifEnabled}
      onClose={() => setDrawerOpen(false)}
      onSignIn={handleSignIn}
      onSignOut={handleSignOut}
      onBrowserNotifToggle={handleBrowserNotifToggle}
      onSubmitted={() => refreshCommunityPool(true)}
    />
    </Suspense>
  );

  if (phase === 'gameover') {
    const completedRound = lives > 0 && itemsSeen >= GAME_CONFIG.roundLength;
    return (
      <>
        <Suspense fallback={<main className="flex min-h-dvh items-center justify-center bg-[#0E0F0C] font-mono text-xs text-[#B8B2A3]">Preparing your case file…</main>}>
        <CaseFileView
          score={score}
          best={best}
          itemsSeen={itemsSeen}
          completedRound={completedRound}
          isNewBest={runHadNewBest}
          foolerLabel={foolerInfo.label}
          foolerStamp={foolerInfo.stamp}
          foolerImage={foolerInfo.image}
          insight={insight}
          playStyle={playStyle}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          aiImpact={aiImpact}
          rankInfo={rankInfo}
          onRestart={handleRestart}
          onOpenCommunity={() => openCommunity('submit')}
        />
        </Suspense>
        {drawerNode}
      </>
    );
  }

  const oneFromBest = isOneFromBest(score, best);
  const showReturningNote = phase === 'ready' && itemsSeen === 0 && best > 0;
  const isUrgentTimer = contentVisible && timeLeftSec !== null && timeLeftSec <= 4;
  const timerScale =
    currentRound.timeLimitSec && timeLeftSec !== null
      ? Math.max(0, Math.min(1, timeLeftSec / currentRound.timeLimitSec))
      : 1;
  const roundIsEnding = isRoundComplete(itemsSeen, lives);

  if (currentRound.mode === 'wiki') {
    const a = currentRound.article;
    return (
      <>
        <ImmersiveRoundFrame
          key={`imm-wiki-${a.id}-${roundNumber}`}
          timerScale={timerScale}
          timerActive={contentVisible && phase === 'ready'}
          timeLeftSec={contentVisible ? timeLeftSec : currentRound.timeLimitSec}
          phase={phase}
          outcome={outcome}
          faceMood={faceMood}
          showLookAroundHint={phase === 'ready'}
          revealTitle={a.title}
          revealCredit={a.credit}
          revealLicense={a.license}
          revealDate={a.revisionDate ? `rev. ${a.revisionDate}` : null}
          revealUrl={a.sourceUrl}
          revealUrlLabel={
            a.sourceUrl
              ? a.isAI
                ? 'Read WikiProject AI Cleanup case'
                : 'View Wikipedia revision'
              : null
          }
          revealIsAI={a.isAI}
          sureSelected={sureSelected}
          onToggleSure={() => setSureSelected((selected) => !selected)}
          onGuess={(choice) => handleBinaryGuess(choice, false)}
          onAdvance={() => advanceToNext()}
        >
          {/* Uniform clean encyclopedia template: key photo + quick-facts infobox + short script; zero Wikipedia chrome/author/date before answer */}
          <article
            data-testid="wiki-article-view"
            className="h-full w-full overflow-y-auto bg-[#faf9f6] px-4 py-5 text-[#202122] sm:px-8 sm:py-7"
          >
            <div className="mx-auto max-w-[680px]">
              <div className="border-b border-[#a2a9b1] pb-2.5">
                <h1 className="font-serif text-2xl font-normal leading-tight text-[#000000] sm:text-3xl">
                  {a.title}
                </h1>
                <p className="mt-1 font-sans text-xs tracking-wide text-[#54595d]">
                  {a.subtitle}
                </p>
              </div>

              <div className="mt-4 flex flex-col gap-5 sm:flex-row-reverse sm:items-start">
                {/* Key visual + concise quick-facts box */}
                <aside className="w-full shrink-0 border border-[#c8ccd1] bg-[#f8f9fa] p-2.5 sm:w-[250px]">
                  {!wikiImgFailed && (
                    <figure className="mb-2.5">
                      <img
                        src={a.imageFile}
                        alt={a.title}
                        onError={() => { setWikiImgFailed(true); handleBrokenImage(); }}
                        className="aspect-[16/10] w-full border border-[#eaecf0] bg-[#e9ecef] object-cover"
                      />
                      <figcaption className="mt-1.5 font-sans text-[11px] leading-snug text-[#54595d]">
                        {a.imageCaption}
                      </figcaption>
                    </figure>
                  )}
                  <dl className="divide-y divide-[#eaecf0] border-t border-[#eaecf0] font-sans text-[12px]">
                    {a.quickFacts.map((fact) => (
                      <div key={fact.label} className="grid grid-cols-[92px_1fr] gap-2 py-1.5">
                        <dt className="font-semibold text-[#54595d]">{fact.label}</dt>
                        <dd className="text-[#202122]">{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                </aside>

                {/* Crisp 2-paragraph lead script */}
                <div className="min-w-0 flex-1 space-y-3.5 font-serif text-[15.5px] leading-[1.68] text-[#202122] sm:text-[16px]">
                  {a.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
              </div>
            </div>
          </article>
        </ImmersiveRoundFrame>
        {drawerNode}
      </>
    );
  }

  if (currentRound.mode === 'web') {
    const s = currentRound.site;
    return (
      <>
        <ImmersiveRoundFrame
          key={`imm-web-${s.id}-${roundNumber}`}
          timerScale={timerScale}
          timerActive={contentVisible && phase === 'ready'}
          timeLeftSec={contentVisible ? timeLeftSec : null}
          phase={phase}
          outcome={outcome}
          faceMood={faceMood}
          showLookAroundHint={phase === 'ready'}
          revealTitle={s.title}
          revealCredit={s.credit}
          revealLicense={s.license}
          revealDate={s.lastCommitDate ? `last push ${s.lastCommitDate}` : null}
          revealUrl={s.sourceUrl}
          revealUrlLabel={
            s.liveUrl ? 'Open live website' : s.sourceUrl ? 'Open repository / site' : null
          }
          revealIsAI={s.isAI}
          sureSelected={sureSelected}
          onToggleSure={() => setSureSelected((selected) => !selected)}
          guessEnabled={contentVisible}
          onGuess={(choice) => handleBinaryGuess(choice, false)}
          onAdvance={() => advanceToNext()}
        >
          {/* Live website inside sandboxed timed viewport with local HTML mirror fallback */}
          <WebRoundView
            site={s}
            phase={phase}
            onContentVisible={handleContentVisible}
          />
        </ImmersiveRoundFrame>
        {drawerNode}
      </>
    );
  }

  let noteTone = 'text-[#EDE6D6]';
  if (phase === 'scanning') noteTone = 'text-[#EDE6D6]';
  else if (phase === 'stamped' && outcome && showNote) {
    noteTone = outcome.correct ? 'text-[#7CFFCB]' : 'text-[#FF3B30]';
  }

  return (
    <div
      className={`desk-grain flex h-dvh w-full flex-col justify-between px-4 py-3 sm:px-6 sm:py-4 ${getDeskLampClass(
        streak,
      )}`}
    >
      {/* Live in-app notification bar toast */}
      {toastAlert && (
        <button
          type="button"
          onClick={() => {
            setToastAlert(null);
            openCommunity('alerts');
          }}
          className="animate-toast-in fixed top-3 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 items-center justify-between gap-2 border-2 border-[#FFD400] bg-[#171914] px-3.5 py-2 text-left font-mono text-[11px] text-[#EDE6D6] shadow-[0_12px_32px_rgba(0,0,0,0.8)]"
        >
          <span className="min-w-0 truncate">
            <span
              className={
                toastAlert.wasCorrect
                  ? 'inline-flex items-center gap-0.5 font-semibold text-[#7CFFCB]'
                  : 'inline-flex items-center gap-0.5 font-semibold text-[#FF3B30]'
              }
            >
              {toastAlert.wasCorrect ? (
                <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
              ) : (
                <X className="h-3 w-3 stroke-[3]" aria-hidden="true" />
              )}
              {toastAlert.wasCorrect ? 'RIGHT' : 'WRONG'}
            </span>{' '}
            on {toastAlert.submissionTitle} ({toastAlert.correctGuesses}/{toastAlert.totalGuesses})
          </span>
          <span className="shrink-0 font-semibold text-[#FFD400]">VIEW</span>
        </button>
      )}

      {/* Compact single-row game HUD (tested zero-collision on 360px) */}
      <header className="mx-auto flex w-full max-w-[460px] shrink-0 items-center justify-between gap-1.5 sm:gap-2">
        <span className="font-display shrink-0 whitespace-nowrap text-[13px] font-extrabold tracking-tight text-[#EDE6D6] sm:text-lg">
          {STRINGS.appTitle}
        </span>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <div className="flex items-baseline gap-1 font-mono">
            <span className="hidden text-[10px] tracking-[0.08em] text-[#A49E90] sm:inline">
              {STRINGS.scoreLabel}
            </span>
            <span
              className="text-lg font-semibold leading-none text-[#FFD400] tabular-nums"
              data-testid="hud-score"
              aria-label={`Score ${score}`}
            >
              {score}
            </span>
          </div>

          <LivesDisplay lives={lives} />

          <button
            type="button"
            aria-label="Privacy and local data controls"
            onClick={() => setPrivacyOpen(true)}
            className="flex h-8 w-8 items-center justify-center text-[#B8B2A3] hover:text-[#FFD400]"
            data-testid="privacy-open-btn"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="open-profile-btn"
            aria-label="Profile"
            onClick={() => openCommunity('profile')}
            className="flex h-8 w-8 items-center justify-center text-[#B8B2A3] hover:text-[#FFD400]"
          >
            <UserIcon className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={unreadCount > 0 ? `Alerts (${unreadCount} unread)` : 'Community alerts'}
            onClick={() => openCommunity('alerts')}
            className="relative flex h-8 w-8 items-center justify-center text-[#B8B2A3] hover:text-[#FFD400]"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center bg-[#FFD400] px-1 font-mono text-[9px] font-bold text-[#0E0F0C]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            onClick={() => {
              const next = deskAudio.toggleMute();
              setMuted(next);
            }}
            className="flex h-8 w-8 items-center justify-center text-[#B8B2A3] hover:text-[#EDE6D6]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Timed challenge countdown bar (transform-only GPU animation) */}
      <div className="mx-auto mt-1.5 h-1 w-full max-w-[460px] shrink-0 overflow-hidden bg-[#1C1F19]">
        {currentRound.timeLimitSec !== null && phase === 'ready' && (
          <div
            className="h-full w-full origin-left transition-transform duration-100 linear"
            style={{
              transform: `scaleX(${timerScale})`,
              backgroundColor: isUrgentTimer ? '#EDE6D6' : '#FFD400',
            }}
          />
        )}
      </div>

      {/* Scroll-safe main challenge desk (zero clipping on short screens, no scroll on normal rounds) */}
      <main className="mx-auto flex min-h-0 w-full max-w-[460px] flex-1 flex-col items-center overflow-y-auto overscroll-contain py-2">
        <div className="my-auto flex w-full flex-col items-center gap-3 sm:gap-3.5">
          <div className="flex min-h-[42px] w-full flex-col items-center justify-end pb-1 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[10px] tracking-[0.09em]">
              <span data-testid="round-mode" className="font-semibold text-[#FFD400]">
                {MODE_LABELS[currentRound.mode]}
              </span>
              <span className="text-[#B8B2A3] tabular-nums" data-testid="round-progress">
                {STRINGS.roundProgressLabel(
                  phase === 'ready' ? itemsSeen + 1 : itemsSeen,
                  GAME_CONFIG.roundLength,
                )}
              </span>
              {showReturningNote && (
                <span className="text-[#B8B2A3] tabular-nums">
                  {STRINGS.returningNote(best)}
                </span>
              )}
              {oneFromBest && phase === 'ready' && !showReturningNote && (
                <span className="font-semibold text-[#FFD400]">{STRINGS.oneFromBest}</span>
              )}
              {phase === 'ready' && timeLeftSec !== null && (
                <span
                  className={`font-semibold tabular-nums ${
                    isUrgentTimer ? 'text-[#EDE6D6]' : 'text-[#A49E90]'
                  }`}
                >
                  {Math.ceil(timeLeftSec)}s LEFT
                </span>
              )}
              {phase === 'stamped' && outcome?.isSure && (
                <span className="font-semibold text-[#FFD400]">
                  {outcome.correct ? '+2 SURE' : '-2 SURE'}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center justify-center gap-2.5">
              <ForgerFace mood={faceMood} size={36} />
              <p
                data-testid="forger-note"
                className={`inline-flex items-center justify-center gap-1.5 font-mono text-[13px] font-medium leading-snug sm:text-[14px] ${noteTone} ${
                  phase === 'stamped' && showNote ? 'animate-note-in' : ''
                }`}
              >
                {phase === 'stamped' && showNote && outcome && (
                  outcome.correct ? (
                    <Check className="h-3.5 w-3.5 shrink-0 stroke-[3]" aria-hidden="true" />
                  ) : (
                    <X className="h-3.5 w-3.5 shrink-0 stroke-[3]" aria-hidden="true" />
                  )
                )}
                <span>{phase === 'stamped' && !showNote ? '\u00A0' : forgerNote}</span>
              </p>
            </div>
            {swapNotice && (
              <p className="mt-0.5 font-mono text-[10px] text-[#EDE6D6]">{swapNotice}</p>
            )}
            {!swapNotice && poolNotice && (
              <p className="mt-0.5 font-mono text-[10px] text-[#C7C1B2]">{poolNotice}</p>
            )}
            {!swapNotice && !poolNotice && psychHint && (
              <p className="mt-0.5 font-mono text-[10px] text-[#FFD400]/90">
                {psychHint}
              </p>
            )}
          </div>

          {/* Active modality view */}
          {currentRound.mode === 'photo' && (
            <EvidenceCard
              key={`photo-${currentRound.item.id}-${roundNumber}`}
              item={currentRound.item}
              roundNumber={roundNumber}
              phase={phase}
              lastGuess={outcome ? { correct: outcome.correct, wasAI: outcome.wasAI } : null}
              showNote={showNote}
              autoAdvancing={isAutoAdvancing}
              onGuess={(choice) => handleBinaryGuess(choice, false)}
              onAdvance={() => advanceToNext()}
              onBrokenImage={handleBrokenImage}
              onContentVisible={handleContentVisible}
            />
          )}

          {currentRound.mode === 'voice' && (
            <VoiceRoundView
              key={`voice-${currentRound.clip.id}-${roundNumber}`}
              round={currentRound}
              phase={phase}
              outcome={outcome}
              autoAdvancing={isAutoAdvancing}
              paused={drawerOpen}
              onAdvance={() => advanceToNext()}
              onBrokenMedia={handleBrokenImage}
              onContentVisible={handleContentVisible}
            />
          )}

          {currentRound.mode === 'showdown' && (
            <ShowdownView
              key={`sd-${roundNumber}`}
              round={currentRound}
              phase={phase}
              pickedSide={pickedSide}
              outcome={outcome}
              autoAdvancing={isAutoAdvancing}
              onPickSide={handleShowdownPick}
              onAdvance={() => advanceToNext()}
              onBrokenImage={handleBrokenImage}
              onContentVisible={handleContentVisible}
            />
          )}

          {currentRound.mode === 'chat' && (
            <ChatLabView
              key={`chat-${currentRound.chat.id}-${roundNumber}`}
              round={currentRound}
              phase={phase}
              outcome={outcome}
              autoAdvancing={isAutoAdvancing}
              onAdvance={() => advanceToNext()}
            />
          )}

          {currentRound.mode === 'community' && (
            <CommunityRoundView
              key={`pub-${currentRound.submission.id}-${roundNumber}`}
              round={currentRound}
              phase={phase}
              outcome={outcome}
              autoAdvancing={isAutoAdvancing}
              onAdvance={() => advanceToNext()}
              onBrokenImage={handleBrokenImage}
              onContentVisible={handleContentVisible}
            />
          )}

          {/* Reveal detail: verified photo fact, AI tell, or real external discovery link */}
          {phase === 'stamped' && outcome && showNote && (
            <div className="flex w-full max-w-[400px] flex-col items-center gap-1 text-center font-mono text-[11px] leading-snug">
              {outcome.revealTell && <p className="text-[#EDE6D6]">{outcome.revealTell}</p>}
              {outcome.revealFact && <p className="text-[#C7C1B2]">{outcome.revealFact}</p>}
              {outcome.revealUrl && outcome.revealUrlLabel && (
                <a
                  href={outcome.revealUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#FFD400] underline underline-offset-2 hover:opacity-90"
                >
                  <span>{outcome.revealUrlLabel}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Bottom thumb zone */}
      <footer className="mx-auto w-full max-w-[460px] shrink-0 pt-1 pb-[max(0.2rem,env(safe-area-inset-bottom))]">
        {phase === 'ready' && (
          <button
            type="button"
            data-testid="sure-toggle"
            aria-pressed={sureSelected}
            onClick={() => setSureSelected((selected) => !selected)}
            className={`mx-auto mb-2 flex min-h-[34px] w-full max-w-[176px] items-center justify-center border px-3 font-mono text-[10px] font-bold tracking-[0.08em] transition-colors ${
              sureSelected
                ? 'border-[#FFD400] bg-[#FFD400] text-[#0E0F0C]'
                : 'border-[#8A8578] bg-[#171914] text-[#EDE6D6] hover:border-[#FFD400]'
            }`}
          >
            {sureSelected ? '✓ I’M SURE · 2×' : 'I’M SURE'}
          </button>
        )}
        {phase === 'stamped' ? (
          <button
            type="button"
            data-testid="next-round-btn"
            onClick={() => advanceToNext()}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#FFD400] px-5 font-display text-xl font-extrabold tracking-wide text-[#0E0F0C] transition-transform duration-100 hover:opacity-90 active:scale-[0.98]"
          >
            <span>{roundIsEnding ? STRINGS.btnNextFinal : STRINGS.btnNext}</span>
            <ArrowRight className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
          </button>
        ) : currentRound.mode === 'chat' ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={phase !== 'ready'}
              onClick={() => handleChatGuess(1)}
              className="flex min-h-[56px] items-center justify-center border-2 border-[#EDE6D6]/75 bg-[#171914] font-display text-lg font-extrabold tracking-wide text-[#EDE6D6] transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] disabled:opacity-45"
            >
              PERSON 1
            </button>
            <button
              type="button"
              disabled={phase !== 'ready'}
              onClick={() => handleChatGuess(2)}
              className="flex min-h-[56px] items-center justify-center border-2 border-[#EDE6D6]/75 bg-[#171914] font-display text-lg font-extrabold tracking-wide text-[#EDE6D6] transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] disabled:opacity-45"
            >
              PERSON 2
            </button>
          </div>
        ) : currentRound.mode === 'showdown' ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={phase !== 'ready'}
              onClick={() => handleShowdownPick('left')}
              className="flex min-h-[56px] items-center justify-center border-2 border-[#EDE6D6]/75 bg-[#171914] font-display text-xl font-extrabold text-[#EDE6D6] transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] disabled:opacity-45"
            >
              A IS FAKE
            </button>
            <button
              type="button"
              disabled={phase !== 'ready'}
              onClick={() => handleShowdownPick('right')}
              className="flex min-h-[56px] items-center justify-center border-2 border-[#EDE6D6]/75 bg-[#171914] font-display text-xl font-extrabold text-[#EDE6D6] transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] disabled:opacity-45"
            >
              B IS FAKE
            </button>
          </div>
        ) : (
          <SureButtonBar
            disabled={phase !== 'ready'}
            aiLabel={currentRound.mode === 'voice' ? 'AI VOICE' : 'AI'}
            realLabel={currentRound.mode === 'voice' ? 'HUMAN' : 'REAL'}
            showHoldHint={roundNumber === 4 || roundNumber === 6}
            onGuess={handleBinaryGuess}
          />
        )}

        <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-[#8A8578]">
          <button
            type="button"
            onClick={() => openCommunity('submit')}
            className="inline-flex items-center gap-1 font-semibold text-[#C7C1B2] hover:text-[#FFD400]"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>Upload yours</span>
          </button>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline">{STRINGS.keyboardHint}</span>
            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={() => {
                  setReviewOpen(true);
                  const url = new URL(window.location.href);
                  url.searchParams.set('review', '1');
                  window.history.replaceState({}, '', url.pathname + url.search);
                }}
                className="underline underline-offset-2 hover:text-[#FFD400]"
              >
                {STRINGS.reviewLink}
              </button>
            )}
          </div>
        </div>
      </footer>

      {drawerNode}
    </div>
  );
}
