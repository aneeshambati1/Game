import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rulesText = fs.readFileSync('firestore.rules', 'utf8');

test('rules declare version 2 and default-deny catch-all', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('all blueprint collections are explicitly matched and guarded', () => {
  for (const col of [
    '/users/{userId}',
    '/submissions/{submissionId}',
    '/submissionMedia/{submissionId}',
    '/guesses/{guessId}',
    '/notifications/{notificationId}',
  ]) {
    assert.ok(rulesText.includes(`match ${col}`), `Missing match block for ${col}`);
  }
});

test('Dirty Dozen static invariants enforced across all collections', () => {
  // 1-4: identity, counters, strict keys, verified email
  assert.match(rulesText, /email_verified == true/);
  assert.match(rulesText, /hasAll\(/);
  assert.match(rulesText, /hasOnly\(/);
  assert.match(rulesText, /incoming\(\)\.totalGuesses == 0/);
  // 5-6: action-based affectedKeys and owner check
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(\['title', 'content', 'sourceUrl', 'tell', 'status', 'updatedAt'\]\)/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(\['totalGuesses', 'correctGuesses', 'wrongGuesses', 'updatedAt'\]\)/);
  // 7-8: one-vote-per-uid and atomic getAfter verification
  assert.match(rulesText, /guessId == request\.auth\.uid/);
  assert.match(rulesText, /existsAfter\(/);
  assert.match(rulesText, /getAfter\(/);
  // 9-12: string bounds, PII isolation, notification scoping, valid ID regex
  assert.match(rulesText, /isValidId\(/);
  assert.match(rulesText, /existing\(\)\.recipientId == request\.auth\.uid/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  // Self-vote prevention on community submissions and notifications
  assert.match(rulesText, /existing\(\)\.ownerId != request\.auth\.uid/);
  assert.match(rulesText, /incoming\(\)\.recipientId != request\.auth\.uid/);
  // Editable user profile fields explicitly bounded and allowlisted
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(\['displayName', 'bio', 'location', 'photoUrl', 'browserNotificationsEnabled', 'updatedAt'\]\)/);
  assert.match(rulesText, /data\.bio\.size\(\) <= 160/);
  assert.match(rulesText, /data\.location\.size\(\) <= 60/);
});
