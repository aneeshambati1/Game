# BEAT THE FORGER — Production deployment

## Vercel project

- Project: beat-the-forger-live
- Repository: aneeshambati1/Game
- Production branch: main
- Framework: Vite
- Install: bun install --frozen-lockfile
- Build: bun run build
- Output: dist
- Node.js: 24.x

The production build generates src/data/runtime-media.json from the local media files. All source-catalogue entries remain in the repository; rounds only select media files that actually exist in the checkout. The active photo and voice pools are checked for equal real/AI counts.

## Optional Gemini features

Configure GEMINI_API_KEY in Vercel Project Settings for Preview and Production to enable live AI wiki/chat rounds. Without it, live Gemini endpoints return HTTP 503 and the game can use its bundled local rounds. Keep the key server-side; never use a VITE_ prefix.

## Firebase community features

firebase.json targets the named Firestore database and firestore.rules. Before enabling production community sign-in, add the production hostname to Firebase Authentication's authorised domains and verify Google sign-in is enabled.

Deploy rules from an authenticated Firebase CLI session with:
firebase deploy --only firestore:rules

Community submissions currently store answer fields in public-readable documents. Firestore rules cannot redact individual document fields. Until the game moves answer data into a protected server-side store and validates guesses through a trusted backend, community answers and community score aggregates should not be treated as secret or tamper-resistant.
