import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { CommunityRoundItem } from '../game/arenaTypes';

export type SubmissionKind = 'photo' | 'website' | 'wikipedia' | 'text';

export interface SubmissionRecord extends CommunityRoundItem {
  status: 'public' | 'hidden';
  createdAtMs: number;
}

export interface NotificationRecord {
  id: string;
  recipientId: string;
  submissionId: string;
  submissionTitle: string;
  submissionKind: SubmissionKind;
  actorUid: string;
  wasCorrect: boolean;
  totalGuesses: number;
  correctGuesses: number;
  read: boolean;
  createdAtMs: number;
}

export interface UserProfileData {
  displayName: string;
  email: string;
  photoUrl: string;
  bio: string;
  location: string;
  browserNotificationsEnabled: boolean;
}

export const FIELD_LIMITS = {
  displayNameMax: 60,
  bioMax: 160,
  locationMax: 60,
  emailMax: 120,
  titleMin: 3,
  titleMax: 80,
  contentMax: 500,
  urlMax: 300,
  tellMax: 220,
  dataUrlMax: 180000,
} as const;

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > FIELD_LIMITS.urlMax) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/** In-memory cache so thumbnails load once and share cleanly across queue, live round, and MINE tab. */
const submissionMediaCache = new Map<string, string>();
const submissionMediaInFlight = new Map<string, Promise<string | null>>();

export function getCachedSubmissionMedia(submissionId: string): string | null {
  return submissionMediaCache.get(submissionId) ?? null;
}

/**
 * Compresses a user-selected image file to a small <=720px WebP (or JPEG fallback)
 * data URL strictly under 180KB so it fits safely in submissionMedia/{id}.
 */
export async function compressImageFile(file: File): Promise<{
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg';
}> {
  const looksLikeImage =
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name);
  if (!looksLikeImage) {
    throw new Error('Please select an image file (JPG, PNG, or WebP).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error('Could not decode this image format. Try JPG, PNG, or WebP.'));
      el.src = objectUrl;
    });

    const maxSide = 720;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not supported on this browser.');
    ctx.fillStyle = '#0E0F0C';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.72;
    let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
    let dataUrl = canvas.toDataURL(mimeType, quality);

    if (!dataUrl.startsWith('data:image/webp;base64,')) {
      mimeType = 'image/jpeg';
      dataUrl = canvas.toDataURL(mimeType, quality);
    }

    while (dataUrl.length > FIELD_LIMITS.dataUrlMax && quality > 0.32) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL(mimeType, quality);
    }

    if (dataUrl.length > FIELD_LIMITS.dataUrlMax) {
      throw new Error('Image is still too large after compression. Try a smaller photo or link.');
    }
    return { dataUrl, mimeType };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const inFlightProfiles = new Map<string, Promise<boolean>>();

function defaultDisplayName(user: User): string {
  return (user.displayName || user.email?.split('@')[0] || 'Investigator').slice(
    0,
    FIELD_LIMITS.displayNameMax,
  );
}

function defaultPhotoUrl(user: User): string {
  return user.photoURL && isValidHttpsUrl(user.photoURL)
    ? user.photoURL.slice(0, FIELD_LIMITS.urlMax)
    : '';
}

export async function ensureUserProfile(
  user: User,
  browserNotificationsEnabled?: boolean,
): Promise<boolean> {
  // Deduplicate concurrent bootstrap calls on the same UID (e.g., StrictMode / auth listener)
  if (typeof browserNotificationsEnabled !== 'boolean') {
    const existingPromise = inFlightProfiles.get(user.uid);
    if (existingPromise) return existingPromise;
  }

  const run = (async (): Promise<boolean> => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const displayName = defaultDisplayName(user);
    const email = (user.email || '').slice(0, FIELD_LIMITS.emailMax);
    const photoUrl = defaultPhotoUrl(user);

    let op: OperationType = OperationType.GET;
    try {
      return await runTransaction(db, async (tx) => {
        op = OperationType.GET;
        const snap = await tx.get(ref);

        if (!snap.exists()) {
          op = OperationType.CREATE;
          const initialEnabled = browserNotificationsEnabled ?? false;
          tx.set(ref, {
            displayName,
            email,
            photoUrl,
            bio: '',
            location: '',
            browserNotificationsEnabled: initialEnabled,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return initialEnabled;
        }

        const existing = snap.data() as {
          displayName?: string;
          photoUrl?: string;
          browserNotificationsEnabled?: boolean;
        };
        const nextEnabled =
          typeof browserNotificationsEnabled === 'boolean'
            ? browserNotificationsEnabled
            : Boolean(existing.browserNotificationsEnabled);

        if (
          typeof browserNotificationsEnabled === 'boolean' &&
          nextEnabled !== Boolean(existing.browserNotificationsEnabled)
        ) {
          op = OperationType.UPDATE;
          tx.update(ref, {
            browserNotificationsEnabled: nextEnabled,
            updatedAt: serverTimestamp(),
          });
        }

        return nextEnabled;
      });
    } catch (err) {
      handleFirestoreError(err, op, path);
    }
  })();

  if (typeof browserNotificationsEnabled !== 'boolean') {
    inFlightProfiles.set(user.uid, run);
    void run.finally(() => {
      if (inFlightProfiles.get(user.uid) === run) {
        inFlightProfiles.delete(user.uid);
      }
    });
  }

  return run;
}

export async function fetchUserProfile(user: User): Promise<UserProfileData> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return {
        displayName: defaultDisplayName(user),
        email: (user.email || '').slice(0, FIELD_LIMITS.emailMax),
        photoUrl: defaultPhotoUrl(user),
        bio: '',
        location: '',
        browserNotificationsEnabled: false,
      };
    }
    const data = snap.data() as Partial<UserProfileData>;
    return {
      displayName: String(data.displayName || defaultDisplayName(user)).slice(0, FIELD_LIMITS.displayNameMax),
      email: String(data.email || user.email || '').slice(0, FIELD_LIMITS.emailMax),
      photoUrl: String(data.photoUrl || defaultPhotoUrl(user)).slice(0, FIELD_LIMITS.urlMax),
      bio: String(data.bio || '').slice(0, FIELD_LIMITS.bioMax),
      location: String(data.location || '').slice(0, FIELD_LIMITS.locationMax),
      browserNotificationsEnabled: Boolean(data.browserNotificationsEnabled),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  user: User,
  input: { displayName: string; bio: string; location: string },
): Promise<UserProfileData> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  const displayName = input.displayName.trim();
  const bio = input.bio.trim();
  const location = input.location.trim();

  if (displayName.length < 1) {
    throw new Error('Display name cannot be empty.');
  }
  if (displayName.length > FIELD_LIMITS.displayNameMax) {
    throw new Error(`Display name must be ${FIELD_LIMITS.displayNameMax} characters or fewer.`);
  }
  if (bio.length > FIELD_LIMITS.bioMax) {
    throw new Error(`Bio must be ${FIELD_LIMITS.bioMax} characters or fewer.`);
  }
  if (location.length > FIELD_LIMITS.locationMax) {
    throw new Error(`Location must be ${FIELD_LIMITS.locationMax} characters or fewer.`);
  }

  const email = (user.email || '').slice(0, FIELD_LIMITS.emailMax);
  const photoUrl = defaultPhotoUrl(user);

  let op: OperationType = OperationType.GET;
  try {
    return await runTransaction(db, async (tx) => {
      op = OperationType.GET;
      const snap = await tx.get(ref);

      if (!snap.exists()) {
        op = OperationType.CREATE;
        tx.set(ref, {
          displayName,
          email,
          photoUrl,
          bio,
          location,
          browserNotificationsEnabled: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return {
          displayName,
          email,
          photoUrl,
          bio,
          location,
          browserNotificationsEnabled: false,
        };
      }

      const existing = snap.data() as Partial<UserProfileData>;
      op = OperationType.UPDATE;
      tx.update(ref, {
        displayName,
        bio,
        location,
        updatedAt: serverTimestamp(),
      });
      return {
        displayName,
        email: String(existing.email || email),
        photoUrl: String(existing.photoUrl || photoUrl),
        bio,
        location,
        browserNotificationsEnabled: Boolean(existing.browserNotificationsEnabled),
      };
    });
  } catch (err) {
    handleFirestoreError(err, op, path);
  }
}

export interface CreateSubmissionInput {
  kind: SubmissionKind;
  title: string;
  content: string;
  sourceUrl: string;
  mediaUrl: string;
  compressedMedia: { dataUrl: string; mimeType: 'image/webp' | 'image/jpeg' } | null;
  isAI: boolean;
  tell: string;
  authorNameOverride?: string;
}

export async function createPublicSubmission(input: CreateSubmissionInput): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in first to upload a public challenge.');

  const title = input.title.trim().slice(0, FIELD_LIMITS.titleMax);
  const content = input.content.trim().slice(0, FIELD_LIMITS.contentMax);
  const sourceUrl = input.sourceUrl.trim();
  const mediaUrl = input.mediaUrl.trim();
  const tell = input.tell.trim().slice(0, FIELD_LIMITS.tellMax);

  if (title.length < FIELD_LIMITS.titleMin) {
    throw new Error('Title needs at least 3 characters.');
  }
  if (!isValidHttpsUrl(sourceUrl) || !isValidHttpsUrl(mediaUrl)) {
    throw new Error('Links must start with https://');
  }
  if (input.kind === 'photo' && !input.compressedMedia && !mediaUrl) {
    throw new Error('Attach a photo file or paste an https:// image URL.');
  }
  if ((input.kind === 'website' || input.kind === 'wikipedia') && !sourceUrl) {
    throw new Error('Please paste an https:// reference link.');
  }
  if (input.kind === 'text' && content.length < 20) {
    throw new Error('Please enter at least 20 characters of text or attach a text file.');
  }

  const subRef = doc(collection(db, 'submissions'));
  const hasMedia = Boolean(input.compressedMedia);
  const customAuthor = input.authorNameOverride?.trim();
  const authorName = (
    (customAuthor && customAuthor.length > 0 ? customAuthor : null) ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'Player'
  ).slice(0, FIELD_LIMITS.displayNameMax);

  const batch = writeBatch(db);
  batch.set(subRef, {
    ownerId: user.uid,
    authorName,
    kind: input.kind,
    title,
    content,
    sourceUrl,
    hasMedia,
    mediaUrl: hasMedia ? '' : mediaUrl,
    isAI: input.isAI,
    tell,
    status: 'public',
    totalGuesses: 0,
    correctGuesses: 0,
    wrongGuesses: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (input.compressedMedia) {
    const mediaRef = doc(db, 'submissionMedia', subRef.id);
    batch.set(mediaRef, {
      ownerId: user.uid,
      submissionId: subRef.id,
      dataUrl: input.compressedMedia.dataUrl,
      mimeType: input.compressedMedia.mimeType,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    if (input.compressedMedia) {
      submissionMediaCache.set(subRef.id, input.compressedMedia.dataUrl);
    }
    return subRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `submissions/${subRef.id}`);
  }
}

export async function fetchPublicSubmissions(maxItems = 25): Promise<CommunityRoundItem[]> {
  const path = 'submissions';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'public'),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? ''),
        authorName: String(data.authorName ?? 'Community'),
        kind: (data.kind as SubmissionKind) ?? 'text',
        title: String(data.title ?? ''),
        content: String(data.content ?? ''),
        sourceUrl: String(data.sourceUrl ?? ''),
        hasMedia: Boolean(data.hasMedia),
        mediaUrl: String(data.mediaUrl ?? ''),
        mediaDataUrl: getCachedSubmissionMedia(d.id),
        isAI: Boolean(data.isAI),
        tell: String(data.tell ?? ''),
        totalGuesses: Number(data.totalGuesses ?? 0),
        correctGuesses: Number(data.correctGuesses ?? 0),
        wrongGuesses: Number(data.wrongGuesses ?? 0),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchSubmissionMedia(submissionId: string): Promise<string | null> {
  const cached = submissionMediaCache.get(submissionId);
  if (cached) return cached;

  const existing = submissionMediaInFlight.get(submissionId);
  if (existing) return existing;

  const req = (async (): Promise<string | null> => {
    try {
      const snap = await getDoc(doc(db, 'submissionMedia', submissionId));
      if (!snap.exists()) return null;
      const data = snap.data() as { dataUrl?: string };
      const url = typeof data.dataUrl === 'string' ? data.dataUrl : null;
      if (url) submissionMediaCache.set(submissionId, url);
      return url;
    } catch {
      return null;
    } finally {
      submissionMediaInFlight.delete(submissionId);
    }
  })();

  submissionMediaInFlight.set(submissionId, req);
  return req;
}

export async function fetchMySubmissions(uid: string): Promise<SubmissionRecord[]> {
  const path = 'submissions';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt?.toMillis?.() ?? 0;
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          authorName: String(data.authorName ?? ''),
          kind: (data.kind as SubmissionKind) ?? 'text',
          title: String(data.title ?? ''),
          content: String(data.content ?? ''),
          sourceUrl: String(data.sourceUrl ?? ''),
          hasMedia: Boolean(data.hasMedia),
          mediaUrl: String(data.mediaUrl ?? ''),
          mediaDataUrl: getCachedSubmissionMedia(d.id),
          isAI: Boolean(data.isAI),
          tell: String(data.tell ?? ''),
          status: (data.status === 'hidden' ? 'hidden' : 'public') as 'public' | 'hidden',
          totalGuesses: Number(data.totalGuesses ?? 0),
          correctGuesses: Number(data.correctGuesses ?? 0),
          wrongGuesses: Number(data.wrongGuesses ?? 0),
          createdAtMs: Number(ts),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function toggleSubmissionStatus(
  submissionId: string,
  nextStatus: 'public' | 'hidden',
): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'submissions', submissionId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeSubmission(submissionId: string, hasMedia: boolean): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'submissions', submissionId));
    if (hasMedia) {
      batch.delete(doc(db, 'submissionMedia', submissionId));
    }
    await batch.commit();
    submissionMediaCache.delete(submissionId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Records a verified non-owner player's unique guess atomically, increments
 * submission counters, and sends a live notification to the submission owner.
 * Returns { recorded: true } if this player's first vote counted.
 */
export async function recordCommunityGuess(
  submission: CommunityRoundItem,
  guessedAI: boolean,
  wasCorrect: boolean,
): Promise<{ recorded: boolean }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid === submission.ownerId) {
    return { recorded: false };
  }

  const subRef = doc(db, 'submissions', submission.id);
  const guessRef = doc(db, 'submissions', submission.id, 'guesses', user.uid);
  const notifRef = doc(collection(db, 'notifications'));

  try {
    const recorded = await runTransaction(db, async (tx) => {
      const [subSnap, guessSnap] = await Promise.all([tx.get(subRef), tx.get(guessRef)]);
      if (!subSnap.exists() || guessSnap.exists()) return false;

      const s = subSnap.data();
      if (s.status !== 'public' || s.ownerId === user.uid) return false;

      const nextTotal = Number(s.totalGuesses ?? 0) + 1;
      const nextCorrect = Number(s.correctGuesses ?? 0) + (wasCorrect ? 1 : 0);
      const nextWrong = Number(s.wrongGuesses ?? 0) + (wasCorrect ? 0 : 1);

      tx.update(subRef, {
        totalGuesses: nextTotal,
        correctGuesses: nextCorrect,
        wrongGuesses: nextWrong,
        updatedAt: serverTimestamp(),
      });

      tx.set(guessRef, {
        guesserId: user.uid,
        submissionId: submission.id,
        guessedAI,
        wasCorrect,
        createdAt: serverTimestamp(),
      });

      tx.set(notifRef, {
        recipientId: String(s.ownerId),
        submissionId: submission.id,
        submissionTitle: String(s.title).slice(0, FIELD_LIMITS.titleMax),
        submissionKind: (s.kind as SubmissionKind) ?? 'text',
        actorUid: user.uid,
        wasCorrect,
        totalGuesses: nextTotal,
        correctGuesses: nextCorrect,
        read: false,
        createdAt: serverTimestamp(),
      });

      return true;
    });
    return { recorded };
  } catch (err) {
    // Non-fatal during live gameplay if rules/offline deny repeat votes
    console.warn('Community guess vote skipped:', err instanceof Error ? err.message : err);
    return { recorded: false };
  }
}

export function subscribeOwnerNotifications(
  uid: string,
  onData: (items: NotificationRecord[]) => void,
): Unsubscribe {
  const path = 'notifications';
  const q = query(
    collection(db, path),
    where('recipientId', '==', uid),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: NotificationRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            recipientId: String(data.recipientId ?? ''),
            submissionId: String(data.submissionId ?? ''),
            submissionTitle: String(data.submissionTitle ?? ''),
            submissionKind: (data.submissionKind as SubmissionKind) ?? 'text',
            actorUid: String(data.actorUid ?? ''),
            wasCorrect: Boolean(data.wasCorrect),
            totalGuesses: Number(data.totalGuesses ?? 0),
            correctGuesses: Number(data.correctGuesses ?? 0),
            read: Boolean(data.read),
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (error) => {
      // Fall back gracefully without breaking UI if index is building
      console.warn('Notifications listener error:', error.message);
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(items: NotificationRecord[]): Promise<void> {
  const unread = items.filter((n) => !n.read);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  for (const n of unread) {
    batch.update(doc(db, 'notifications', n.id), { read: true });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}
