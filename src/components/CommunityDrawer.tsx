import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  compressImageFile,
  createPublicSubmission,
  fetchMySubmissions,
  fetchSubmissionMedia,
  fetchUserProfile,
  FIELD_LIMITS,
  markAllNotificationsRead,
  removeSubmission,
  saveUserProfile,
  toggleSubmissionStatus,
  type NotificationRecord,
  type SubmissionKind,
  type SubmissionRecord,
} from '../lib/community';

export type DrawerTab = 'profile' | 'submit' | 'uploads' | 'alerts';

interface CommunityDrawerProps {
  open: boolean;
  initialTab: DrawerTab;
  user: User | null;
  authBusy: boolean;
  notifications: NotificationRecord[];
  browserNotifEnabled: boolean;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBrowserNotifToggle: (enabled: boolean) => Promise<void>;
  onSubmitted: () => Promise<void>;
}

const KIND_TABS: Array<{ id: SubmissionKind; label: string; Icon: typeof ImageIcon }> = [
  { id: 'photo', label: 'Photo', Icon: ImageIcon },
  { id: 'website', label: 'Website', Icon: Globe },
  { id: 'wikipedia', label: 'Wiki', Icon: BookOpen },
  { id: 'text', label: 'Text/File', Icon: FileText },
];

function formatCommunityError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const raw = err.message.trim();
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      const msg = (parsed.error || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('insufficient')) {
        return 'Permission denied by database rules. Make sure your signed-in Google email is verified.';
      }
      if (parsed.error) return parsed.error;
    } catch {
      // Fall through to plain text check
    }
  }
  return raw || fallback;
}

export function CommunityDrawer({
  open,
  initialTab,
  user,
  authBusy,
  notifications,
  browserNotifEnabled,
  onClose,
  onSignIn,
  onSignOut,
  onBrowserNotifToggle,
  onSubmitted,
}: CommunityDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>(initialTab);
  const [kind, setKind] = useState<SubmissionKind>('photo');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [tell, setTell] = useState('');
  const [isAI, setIsAI] = useState(false);
  const [compressedMedia, setCompressedMedia] = useState<{
    dataUrl: string;
    mimeType: 'image/webp' | 'image/jpeg';
  } | null>(null);
  const [selectedPhotoName, setSelectedPhotoName] = useState<string | null>(null);
  const [selectedTextName, setSelectedTextName] = useState<string | null>(null);
  const [processingFile, setProcessingFile] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
    showMineLink?: boolean;
  } | null>(null);
  const [uploadsFeedback, setUploadsFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [myUploads, setMyUploads] = useState<SubmissionRecord[]>([]);
  const [loadingUploads, setLoadingUploads] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [expandedUploadId, setExpandedUploadId] = useState<string | null>(null);

  // Profile editor state
  const [profileDisplayName, setProfileDisplayName] = useState('');
  const [savedDisplayName, setSavedDisplayName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileLocation, setProfileLocation] = useState('');
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const loadUploadsList = useCallback(async (uid: string) => {
    setLoadingUploads(true);
    setUploadsFeedback(null);
    try {
      const list = await fetchMySubmissions(uid);
      setMyUploads(list);
      // Load compressed thumbnails for uploaded photo cards
      const missingMedia = list.filter((u) => u.hasMedia && !u.mediaDataUrl);
      if (missingMedia.length > 0) {
        void Promise.all(
          missingMedia.map(async (item) => {
            const dataUrl = await fetchSubmissionMedia(item.id);
            if (!dataUrl) return;
            setMyUploads((prev) =>
              prev.map((u) => (u.id === item.id ? { ...u, mediaDataUrl: dataUrl } : u)),
            );
          }),
        );
      }
    } catch (err) {
      setUploadsFeedback({
        tone: 'err',
        text: formatCommunityError(err, 'Could not load your uploads right now.'),
      });
    } finally {
      setLoadingUploads(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSubmitFeedback(null);
      setUploadsFeedback(null);
      setProfileStatus(null);
      setExpandedUploadId(null);
    }
  }, [open, initialTab]);

  // Fetch saved profile once whenever drawer opens with a signed-in user (never re-fetch on tab switch)
  useEffect(() => {
    if (!open || !user) {
      if (!user) {
        setSavedDisplayName('');
        setProfileDisplayName('');
        setProfileBio('');
        setProfileLocation('');
        setMyUploads([]);
        setExpandedUploadId(null);
      }
      return;
    }
    let active = true;
    setLoadingProfile(true);
    fetchUserProfile(user)
      .then((profile) => {
        if (!active) return;
        setProfileDisplayName(profile.displayName);
        setSavedDisplayName(profile.displayName);
        setProfileBio(profile.bio);
        setProfileLocation(profile.location);
      })
      .catch((err) => {
        if (!active) return;
        setProfileStatus({
          tone: 'err',
          text: formatCommunityError(err, 'Could not load your profile.'),
        });
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => {
      active = false;
    };
  }, [open, user]);

  useEffect(() => {
    if (!open || !user || tab !== 'uploads') return;
    void loadUploadsList(user.uid);
  }, [open, user, tab, loadUploadsList]);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const headerName = savedDisplayName || user?.displayName || user?.email || '';

  const clearAttachedFile = () => {
    setCompressedMedia(null);
    setSelectedPhotoName(null);
    setSelectedTextName(null);
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (textInputRef.current) textInputRef.current.value = '';
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    setSubmitFeedback(null);
    setProcessingFile(true);
    try {
      const compressed = await compressImageFile(file);
      setCompressedMedia(compressed);
      setSelectedPhotoName(file.name);
      setMediaUrl('');
    } catch (err) {
      setCompressedMedia(null);
      setSelectedPhotoName(null);
      setSubmitFeedback({
        tone: 'err',
        text: formatCommunityError(err, 'Image upload failed.'),
      });
    } finally {
      setProcessingFile(false);
    }
  };

  const handleTextFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    setSubmitFeedback(null);
    try {
      const text = await file.text();
      setContent(text.trim().slice(0, FIELD_LIMITS.contentMax));
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, FIELD_LIMITS.titleMax));
      }
      setSelectedTextName(file.name);
    } catch {
      setSubmitFeedback({ tone: 'err', text: 'Could not read that text file.' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setSubmitFeedback({
        tone: 'err',
        text: 'Sign in with Google first to publish publicly.',
      });
      return;
    }
    if (!user.emailVerified) {
      setSubmitFeedback({
        tone: 'err',
        text: 'Your Google account email must be verified before publishing.',
      });
      return;
    }
    setSubmitting(true);
    setSubmitFeedback(null);
    try {
      await createPublicSubmission({
        kind,
        title,
        content,
        sourceUrl,
        mediaUrl,
        compressedMedia,
        isAI,
        tell,
        authorNameOverride: savedDisplayName || profileDisplayName,
      });
      setTitle('');
      setContent('');
      setSourceUrl('');
      setMediaUrl('');
      setTell('');
      clearAttachedFile();
      setSubmitFeedback({
        tone: 'ok',
        text: 'Published! Players can now guess on it live.',
        showMineLink: true,
      });
      await Promise.all([onSubmitted(), loadUploadsList(user.uid)]);
    } catch (err) {
      setSubmitFeedback({
        tone: 'err',
        text: formatCommunityError(err, 'Could not publish right now.'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleVisibility = async (item: SubmissionRecord) => {
    const next = item.status === 'public' ? 'hidden' : 'public';
    setBusyItemId(item.id);
    setUploadsFeedback(null);
    try {
      await toggleSubmissionStatus(item.id, next);
      setMyUploads((prev) => prev.map((u) => (u.id === item.id ? { ...u, status: next } : u)));
      await onSubmitted();
    } catch (err) {
      setUploadsFeedback({
        tone: 'err',
        text: formatCommunityError(err, 'Could not update visibility.'),
      });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDelete = async (item: SubmissionRecord) => {
    setBusyItemId(item.id);
    setUploadsFeedback(null);
    try {
      await removeSubmission(item.id, item.hasMedia);
      setMyUploads((prev) => prev.filter((u) => u.id !== item.id));
      await onSubmitted();
    } catch (err) {
      setUploadsFeedback({
        tone: 'err',
        text: formatCommunityError(err, 'Could not delete upload.'),
      });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setProfileStatus({
        tone: 'err',
        text: 'Sign in with Google first to save profile details.',
      });
      return;
    }
    if (!user.emailVerified) {
      setProfileStatus({
        tone: 'err',
        text: 'Verify your Google account email before saving profile changes.',
      });
      return;
    }
    setSavingProfile(true);
    setProfileStatus(null);
    try {
      const saved = await saveUserProfile(user, {
        displayName: profileDisplayName,
        bio: profileBio,
        location: profileLocation,
      });
      setProfileDisplayName(saved.displayName);
      setSavedDisplayName(saved.displayName);
      setProfileBio(saved.bio);
      setProfileLocation(saved.location);
      setProfileStatus({ tone: 'ok', text: 'Saved' });
    } catch (err) {
      setProfileStatus({
        tone: 'err',
        text: formatCommunityError(err, 'Could not save profile right now.'),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0E0F0C]/85 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Community uploads and notifications"
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-[460px] flex-col overflow-hidden border-2 border-[#EDE6D6] bg-[#121410] text-[#EDE6D6] shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer header */}
        <div className="flex items-center justify-between border-b border-[#2A2D24] bg-[#0E0F0C] px-4 py-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-[#EDE6D6]">
              COMMUNITY DESK
            </h2>
            <p className="truncate font-mono text-[10px] text-[#A49E90]">
              {user ? `Signed in as ${headerName}` : 'Upload publicly & track guesses'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close community panel"
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#2A2D24] text-[#C7C1B2] hover:border-[#FFD400] hover:text-[#FFD400]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Auth bar */}
        <div className="flex items-center justify-between gap-2 border-b border-[#2A2D24] bg-[#171914] px-4 py-2 font-mono text-[11px]">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => void onBrowserNotifToggle(!browserNotifEnabled)}
                className={`flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold transition-opacity ${
                  browserNotifEnabled
                    ? 'border border-[#FFD400] bg-[#FFD400]/15 text-[#FFD400]'
                    : 'border border-[#2A2D24] text-[#C7C1B2] hover:border-[#FFD400]'
                }`}
              >
                <Bell className="h-3 w-3" aria-hidden="true" />
                <span>{browserNotifEnabled ? 'BROWSER ALERTS ON' : 'ENABLE BROWSER ALERTS'}</span>
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onSignOut()}
                className="flex items-center gap-1 text-[10px] text-[#A49E90] hover:text-[#EDE6D6]"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void onSignIn()}
              className="flex min-h-[38px] w-full items-center justify-center gap-2 bg-[#FFD400] px-3 font-mono text-xs font-semibold text-[#0E0F0C] hover:bg-[#ffe042] disabled:opacity-50"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{authBusy ? 'Signing in...' : 'Sign in with Google to upload & get alerts'}</span>
            </button>
          )}
        </div>

        {/* Navigation tabs */}
        <div className="grid grid-cols-4 border-b border-[#2A2D24] font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`min-h-[42px] font-semibold transition-opacity ${
              tab === 'profile'
                ? 'border-b-2 border-[#FFD400] text-[#FFD400]'
                : 'text-[#A49E90] hover:text-[#EDE6D6]'
            }`}
          >
            PROFILE
          </button>
          <button
            type="button"
            onClick={() => setTab('submit')}
            className={`min-h-[42px] font-semibold transition-opacity ${
              tab === 'submit'
                ? 'border-b-2 border-[#FFD400] text-[#FFD400]'
                : 'text-[#A49E90] hover:text-[#EDE6D6]'
            }`}
          >
            UPLOAD
          </button>
          <button
            type="button"
            onClick={() => setTab('uploads')}
            className={`min-h-[42px] font-semibold transition-opacity ${
              tab === 'uploads'
                ? 'border-b-2 border-[#FFD400] text-[#FFD400]'
                : 'text-[#A49E90] hover:text-[#EDE6D6]'
            }`}
          >
            MINE{myUploads.length > 0 ? ` (${myUploads.length})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setTab('alerts')}
            className={`min-h-[42px] font-semibold transition-opacity ${
              tab === 'alerts'
                ? 'border-b-2 border-[#FFD400] text-[#FFD400]'
                : 'text-[#A49E90] hover:text-[#EDE6D6]'
            }`}
          >
            ALERTS{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </button>
        </div>

        {/* Scrollable drawer body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          {tab === 'profile' && (
            <div className="space-y-3 font-mono text-xs">
              {!user ? (
                <div className="border border-[#2A2D24] bg-[#171914] p-4 text-center">
                  <UserIcon className="mx-auto mb-2 h-6 w-6 text-[#A49E90]" aria-hidden="true" />
                  <p className="text-[#EDE6D6]">Sign in to edit and save your profile details.</p>
                  <p className="mt-1 text-[10px] text-[#A49E90]">
                    Display name, bio, and location persist across reloads.
                  </p>
                </div>
              ) : (
                <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3">
                  {profileStatus && (
                    <div
                      role="status"
                      data-testid="profile-status"
                      className={`flex items-center gap-2 border px-3 py-2 font-mono text-xs ${
                        profileStatus.tone === 'ok'
                          ? 'border-[#EDE6D6] bg-[#1A1D16] text-[#EDE6D6]'
                          : 'border-[#FFD400] bg-[#1C1B14] text-[#FFD400]'
                      }`}
                    >
                      {profileStatus.tone === 'ok' ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{profileStatus.text}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="mb-1 block text-[10px] tracking-wider text-[#A49E90]"
                    >
                      EMAIL (READ-ONLY)
                    </label>
                    <input
                      id="profile-email"
                      type="text"
                      readOnly
                      value={user.email || ''}
                      className="w-full border border-[#2A2D24] bg-[#141612] px-3 py-2 text-xs text-[#8A8578]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-display-name"
                      className="mb-1 block text-[10px] tracking-wider text-[#A49E90]"
                    >
                      DISPLAY NAME *
                    </label>
                    <input
                      id="profile-display-name"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.displayNameMax}
                      value={profileDisplayName}
                      onChange={(e) => setProfileDisplayName(e.target.value)}
                      disabled={loadingProfile || savingProfile}
                      placeholder="Your name"
                      className="w-full border border-[#2A2D24] bg-[#0E0F0C] px-3 py-2 text-xs text-[#EDE6D6] placeholder:text-[#5F5B50] focus:border-[#FFD400] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-location"
                      className="mb-1 block text-[10px] tracking-wider text-[#A49E90]"
                    >
                      CITY / COUNTRY
                    </label>
                    <input
                      id="profile-location"
                      type="text"
                      maxLength={FIELD_LIMITS.locationMax}
                      value={profileLocation}
                      onChange={(e) => setProfileLocation(e.target.value)}
                      disabled={loadingProfile || savingProfile}
                      placeholder="Optional"
                      className="w-full border border-[#2A2D24] bg-[#0E0F0C] px-3 py-2 text-xs text-[#EDE6D6] placeholder:text-[#5F5B50] focus:border-[#FFD400] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[10px] tracking-wider text-[#A49E90]">
                      <label htmlFor="profile-bio">BIO</label>
                      <span className="tabular-nums">
                        {profileBio.length}/{FIELD_LIMITS.bioMax}
                      </span>
                    </div>
                    <textarea
                      id="profile-bio"
                      rows={3}
                      maxLength={FIELD_LIMITS.bioMax}
                      value={profileBio}
                      onChange={(e) => setProfileBio(e.target.value)}
                      disabled={loadingProfile || savingProfile}
                      placeholder="Short note about you (optional)"
                      className="w-full resize-none border border-[#2A2D24] bg-[#0E0F0C] px-3 py-2 text-xs text-[#EDE6D6] placeholder:text-[#5F5B50] focus:border-[#FFD400] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loadingProfile || savingProfile}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#FFD400] font-display text-lg font-extrabold tracking-wide text-[#0E0F0C] hover:bg-[#ffe042] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span>
                      {savingProfile
                        ? 'SAVING...'
                        : loadingProfile
                          ? 'LOADING...'
                          : 'SAVE PROFILE'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}

          {tab === 'submit' && (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 font-mono text-xs">
              {submitFeedback && (
                <div
                  role="status"
                  data-testid="submit-status"
                  className={`flex items-center justify-between gap-2 border px-3 py-2 font-mono text-xs ${
                    submitFeedback.tone === 'ok'
                      ? 'border-[#EDE6D6] bg-[#1A1D16] text-[#EDE6D6]'
                      : 'border-[#FFD400] bg-[#1C1B14] text-[#FFD400]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {submitFeedback.tone === 'ok' ? (
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{submitFeedback.text}</span>
                  </span>
                  {submitFeedback.showMineLink && (
                    <button
                      type="button"
                      onClick={() => setTab('uploads')}
                      className="shrink-0 font-semibold text-[#FFD400] underline underline-offset-2"
                    >
                      View in Mine →
                    </button>
                  )}
                </div>
              )}

              {/* Kind selector */}
              <div className="grid grid-cols-4 gap-1.5">
                {KIND_TABS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setKind(id);
                      setSubmitFeedback(null);
                    }}
                    className={`flex flex-col items-center gap-1 border py-2 text-[10px] font-semibold transition-opacity ${
                      kind === id
                        ? 'border-[#FFD400] bg-[#FFD400]/15 text-[#FFD400]'
                        : 'border-[#2A2D24] bg-[#171914] text-[#A49E90] hover:text-[#EDE6D6]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* Title */}
              <div>
                <label className="mb-1 block text-[10px] tracking-wider text-[#A49E90]">
                  TITLE *
                </label>
                <input
                  type="text"
                  required
                  minLength={FIELD_LIMITS.titleMin}
                  maxLength={FIELD_LIMITS.titleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    kind === 'photo'
                      ? 'Morning fog over harbor'
                      : kind === 'website'
                        ? 'Real or fake site name'
                        : kind === 'wikipedia'
                          ? 'Article title'
                          : 'Short headline for this excerpt'
                  }
                  className="w-full border border-[#2A2D24] bg-[#0E0F0C] px-3 py-2 text-xs text-[#EDE6D6] placeholder:text-[#5F5B50] focus:border-[#FFD400] focus:outline-none"
                />
              </div>

              {/* Photo file or URL */}
              {kind === 'photo' && (
                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[#4E4A40] bg-[#171914] px-3 py-3 text-[11px] text-[#EDE6D6] hover:border-[#FFD400]">
                    <Upload className="h-4 w-4 text-[#FFD400]" aria-hidden="true" />
                    <span className="truncate">
                      {processingFile
                        ? 'Compressing image...'
                        : selectedPhotoName
                          ? `Attached: ${selectedPhotoName}`
                          : 'Choose photo file (auto-compressed WebP)'}
                    </span>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => void handleImagePick(e)}
                    />
                  </label>
                  {compressedMedia && (
                    <div className="relative mx-auto w-fit border border-[#2A2D24] bg-[#0E0F0C] p-1">
                      <img
                        src={compressedMedia.dataUrl}
                        alt="Upload preview"
                        className="max-h-40 object-contain"
                      />
                      <button
                        type="button"
                        onClick={clearAttachedFile}
                        aria-label="Remove attached photo"
                        className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center border border-[#EDE6D6] bg-[#0E0F0C]/90 text-[#EDE6D6] hover:border-[#FFD400] hover:text-[#FFD400]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <input
                    type="url"
                    maxLength={FIELD_LIMITS.urlMax}
                    value={mediaUrl}
                    onChange={(e) => {
                      setMediaUrl(e.target.value);
                      if (e.target.value) {
                        clearAttachedFile();
                      }
                    }}
                    placeholder="...or paste an https:// image URL"
                    className="w-full border border-[#2A2D24] bg-[#0E0F0C] px-3 py-2 text-xs text-[#EDE6D6] placeholder:text-[#5F5B50] focus:border-[#FFD400] focus:outline-none"
                  />
                  {!compressedMedia && mediaUrl.startsWith('https://') && (
                    <img
                      src={mediaUrl}
                      alt="Linked image preview"
                      referrerPolicy="no-referrer"
                      className="mx-auto max-h-36 border border-[#2A2D24] object-contain"
                    />
                  )}
                </div>
              )}

              {/* Website or Wikipedia URL */}
              {(kind === 'website' || kind === 'wikipedia') && (
                <div>
                  <label className="mb-1 block text-[10px] tracking-wider text-[#A49E90]">
                    {kind === 'wikipedia' ? 'WIKIPEDIA HTTPS URL *' : 'WEBSITE HTTPS URL *'}
                  </label>
                  <input
                    type="url"
                    required
                    maxLength={FIELD_LIMITS.urlMax}
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder={
                      kind === 'wikipedia'
                        ? 'https://en.wikipedia.org/wiki/...'
                        : 'https://example.org'
                    }
                    className="w-full border border-[#2A2D24] bg-[#0E0F0C] px-3 py-2 text-xs text-[#EDE6D6] placeholder:text-[#5F5B50] focus:border-[#FFD400] focus:outline-none"
                  />
                </div>
              )}

              {/* Text file attach */}
              {kind === 'text' && (
                <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[#4E4A40] bg-[#171914] px-3 py-2.5 text-[11px] text-[#EDE6D6] hover:border-[#FFD400]">
                  <FileText className="h-3.5 w-3.5 text-[#FFD400]" aria-hidden="true" />
                  <span>
                    {selectedTextName ? `Loaded: ${selectedTextName}` : 'Attach .txt / .md file (optional)'}
                  </span>
                  <input
                    ref={textInputRef}
                    type="file"
                    accept=".txt,.md,text/plain,text/markdown"
                    className="sr-only"
                    onChange={(e) => void handleTextFilePick(e)}
                  />
                </label>
              )}

              {/* Content / excerpt */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[10px] tracking-wider text-[#A49E90]">
                  <label>
                    {kind === 'text' ? 'TEXT / REFERENCE *' : 'CONTEXT OR EXCERPT (OPTIONAL)'}
                  </label>
                  <span className="tabular-nums">
                    {content.length}/{FIELD_LIMITS.contentMax}
                  </span>
                </div>
                <textarea
                  rows={3}
                  required={kind === 'text'}
                  maxLength={FIELD_LIMITS.contentMax}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Short excerpt, clue, or description (max 500 chars)..."
                  className="w-full resize-none border border-[#2A2D24] bg-[#0E0F0C] px-3 py-2 text-xs text-[#EDE6D6] placeholder:text-[#5F5B50] focus:border-[#FFD400] focus:outline-none"
                />
              </div>

              {/* Ground truth answer */}
              <div>
                <p className="mb-1 text-[10px] tracking-wider text-[#A49E90]">
                  GROUND TRUTH ANSWER *
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAI(false)}
                    className={`min-h-[42px] border font-semibold ${
                      !isAI
                        ? 'border-[#FFD400] bg-[#FFD400]/15 text-[#FFD400]'
                        : 'border-[#2A2D24] bg-[#171914] text-[#C7C1B2]'
                    }`}
                  >
                    REAL / HUMAN
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAI(true)}
                    className={`min-h-[42px] border font-semibold ${
                      isAI
                        ? 'border-[#FFD400] bg-[#FFD400]/15 text-[#FFD400]'
                        : 'border-[#2A2D24] bg-[#171914] text-[#C7C1B2]'
                    }`}
                  >
                    AI / INVENTED
                  </button>
                </div>
              </div>

              {/* Optional clue revealed after guessing */}
              <div>
                <label className="mb-1 block text-[10px] tracking-wider text-[#A49E90]">
                  REVEAL NOTE (OPTIONAL)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.tellMax}
                  value={tell}
                  onChange={(e) => setTell(e.target.value)}
                  placeholder="What proves it is real or AI?"
                  className="w-full border border-[#2A2D24] bg-[#0E0F0C] px-3 py-2 text-xs text-[#EDE6D6] placeholder:text-[#5F5B50] focus:border-[#FFD400] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || processingFile || !user}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#FFD400] font-display text-lg font-extrabold tracking-wide text-[#0E0F0C] hover:bg-[#ffe042] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Upload className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
                <span>{submitting ? 'PUBLISHING...' : 'PUBLISH TO PUBLIC ARENA'}</span>
              </button>
            </form>
          )}

          {tab === 'uploads' && (
            <div className="space-y-2.5 font-mono text-xs">
              {uploadsFeedback && (
                <div
                  role="status"
                  className="flex items-center gap-2 border border-[#FFD400] bg-[#1C1B14] px-3 py-2 text-xs text-[#FFD400]"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{uploadsFeedback.text}</span>
                </div>
              )}

              {!user ? (
                <p className="py-6 text-center text-[#A49E90]">
                  Sign in with Google to view your uploads and live guess counts.
                </p>
              ) : loadingUploads ? (
                <p className="py-6 text-center text-[#A49E90]">Loading your uploads...</p>
              ) : myUploads.length === 0 ? (
                <p className="py-6 text-center text-[#A49E90]">
                  No public uploads yet. Submit your first item in the Upload tab.
                </p>
              ) : (
                myUploads.map((item) => {
                  const pct =
                    item.totalGuesses > 0
                      ? Math.round((item.correctGuesses / item.totalGuesses) * 100)
                      : 0;
                  const thumbSrc = item.mediaDataUrl || item.mediaUrl || null;
                  const isBusy = busyItemId === item.id;
                  const isExpanded = expandedUploadId === item.id;
                  return (
                    <div
                      key={item.id}
                      data-testid="my-upload-card"
                      className="border border-[#2A2D24] bg-[#171914] p-3"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        {item.kind === 'photo' && (
                          <div className="h-14 w-14 shrink-0 overflow-hidden border border-[#2A2D24] bg-[#0E0F0C]">
                            {thumbSrc ? (
                              <img
                                src={thumbSrc}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#5F5B50]">
                                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                              </div>
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-[#EDE6D6]">{item.title}</p>
                          <p className="mt-0.5 text-[10px] text-[#A49E90]">
                            {item.kind.toUpperCase()} · {item.isAI ? 'AI' : 'REAL'} ·{' '}
                            {item.status.toUpperCase()}
                          </p>
                          {(item.content || item.sourceUrl || thumbSrc) && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedUploadId(isExpanded ? null : item.id)
                              }
                              className="mt-1 text-[10px] font-semibold text-[#FFD400] hover:underline"
                            >
                              {isExpanded ? 'Hide preview' : 'Show preview'}
                            </button>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleVisibility(item)}
                            aria-label={item.status === 'public' ? 'Hide upload' : 'Make public'}
                            className="flex h-8 w-8 items-center justify-center border border-[#2A2D24] text-[#C7C1B2] hover:border-[#FFD400] disabled:opacity-40"
                          >
                            {item.status === 'public' ? (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(item)}
                            aria-label="Delete upload"
                            className="flex h-8 w-8 items-center justify-center border border-[#2A2D24] text-[#C7C1B2] hover:border-[#EDE6D6] hover:text-[#EDE6D6] disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-2.5 space-y-2 border-t border-[#2A2D24] pt-2.5 text-[11px] text-[#C7C1B2]">
                          {thumbSrc && (
                            <img
                              src={thumbSrc}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="max-h-48 w-full border border-[#2A2D24] bg-[#0E0F0C] object-contain"
                            />
                          )}
                          {item.content && <p className="whitespace-pre-line">{item.content}</p>}
                          {item.tell && (
                            <p className="text-[10px] text-[#A49E90]">Reveal note: {item.tell}</p>
                          )}
                          {item.sourceUrl && (
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#FFD400] underline underline-offset-2"
                            >
                              <span>{item.sourceUrl}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      )}

                      <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-[#2A2D24] pt-2 text-center text-[10px]">
                        <div>
                          <span className="block text-sm font-semibold text-[#FFD400] tabular-nums">
                            {item.totalGuesses}
                          </span>
                          <span className="text-[#8A8578]">PLAYED</span>
                        </div>
                        <div>
                          <span className="block text-sm font-semibold text-[#EDE6D6] tabular-nums">
                            {item.correctGuesses}
                          </span>
                          <span className="text-[#8A8578]">RIGHT</span>
                        </div>
                        <div>
                          <span className="block text-sm font-semibold text-[#EDE6D6] tabular-nums">
                            {item.totalGuesses > 0 ? `${pct}%` : '—'}
                          </span>
                          <span className="text-[#8A8578]">ACCURACY</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'alerts' && (
            <div className="space-y-2.5 font-mono text-xs">
              {!user ? (
                <p className="py-6 text-center text-[#A49E90]">
                  Sign in with Google to receive live alerts when players guess your uploads.
                </p>
              ) : (
                <>
                  {notifications.length > 0 && unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead(notifications)}
                      className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FFD400] hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mark all read</span>
                    </button>
                  )}
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-[#A49E90]">
                      No guess alerts yet. Once players vote on your public uploads, live stats appear here.
                    </p>
                  ) : (
                    notifications.map((n) => {
                      const pct =
                        n.totalGuesses > 0
                          ? Math.round((n.correctGuesses / n.totalGuesses) * 100)
                          : 0;
                      return (
                        <div
                          key={n.id}
                          className={`border p-3 ${
                            n.read
                              ? 'border-[#2A2D24] bg-[#141612]'
                              : 'border-[#FFD400]/75 bg-[#1B1D17]'
                          }`}
                        >
                          <p className="text-[#EDE6D6]">
                            Someone guessed{' '}
                            <span
                              className={
                                n.wasCorrect
                                  ? 'inline-flex items-center gap-0.5 font-semibold text-[#7CFFCB]'
                                  : 'inline-flex items-center gap-0.5 font-semibold text-[#FF3B30]'
                              }
                            >
                              {n.wasCorrect ? (
                                <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                              ) : (
                                <X className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                              )}
                              {n.wasCorrect ? 'RIGHT' : 'WRONG'}
                            </span>{' '}
                            on <span className="font-semibold">{n.submissionTitle}</span>
                          </p>
                          <p className="mt-1 text-[10px] text-[#A49E90]">
                            {n.correctGuesses}/{n.totalGuesses} players right ({pct}%) ·{' '}
                            {n.submissionKind.toUpperCase()}
                          </p>
                        </div>
                      );
                    })
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
