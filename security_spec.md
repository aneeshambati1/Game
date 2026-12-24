# Security Specification — BEAT THE FORGER Community Arena

## 1. Data Invariants
1. **PII Isolation**: User email addresses exist exclusively in `/users/{userId}` and are readable only by `request.auth.uid == userId`. `/submissions` never stores emails.
2. **Submission Ownership**: Only a verified signed-in user can create a submission, with `ownerId == request.auth.uid`, counters strictly initialized to `0`, and `status == 'public'`.
3. **Deduplicated Atomic Voting**: Each user can create at most one `/submissions/{submissionId}/guesses/{guessId}` where `guessId == request.auth.uid`, atomically paired (`getAfter`) with a `+1` increment on the parent submission's `totalGuesses` and matching `correctGuesses` or `wrongGuesses` counter.
4. **Media Separation**: Compressed image data URLs (`<= 180 KB`, strictly `data:image/webp;base64,` or `data:image/jpeg;base64,`) live in immutable `/submissionMedia/{submissionId}` docs linked atomically to `/submissions/{submissionId}`.
5. **Owner-Only Notifications**: `/notifications/{notificationId}` documents are readable, markable as read, and deletable exclusively by `recipientId == request.auth.uid`. Creation requires verifying `recipientId` equals the parent submission's `ownerId` and that the parent submission's `totalGuesses` was incremented atomically in the same batch.
6. **Immutable Fields & Server Timestamps**: `ownerId`, `authorName`, `kind`, `isAI`, `createdAt`, `recipientId`, `actorUid`, `guesserId`, and `submissionId` never change after create. All timestamps strictly equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing (Submission)**: Create `/submissions/s1` with `ownerId: "victimUid"` != `request.auth.uid`.
2. **Counter Poisoning (Create)**: Create `/submissions/s1` with `totalGuesses: 9999`.
3. **Shadow Field Injection**: Create `/submissions/s1` with extra ghost field `isVerified: true`.
4. **Unverified Email Write**: Create `/submissions/s1` with `request.auth.token.email_verified == false`.
5. **Owner Counter Tampering**: Owner updates `/submissions/s1` setting `correctGuesses: 500`.
6. **Non-Owner Content Hijack**: Another user updates `/submissions/s1` changing `title` or `status`.
7. **Duplicate Vote Spam**: Create `/submissions/s1/guesses/spoofedDocId` where `guessId != request.auth.uid`.
8. **Unsynced Counter Increment**: Increment `totalGuesses` without atomically creating `/submissions/s1/guesses/{uid}`.
9. **Value Poisoning**: Update `/submissions/s1` with `title: "x".repeat(200)` (exceeds 80 chars).
10. **PII Cross-Read**: User B reads `/users/userA`.
11. **Notification Scraping / Forgery**: User B lists `/notifications` without `recipientId == userB`, or creates notification with `read: true` or wrong `recipientId`.
12. **Path ID Poisoning**: Create `/submissions/bad$id!space` or `id.size() > 128`.
