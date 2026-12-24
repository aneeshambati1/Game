# BEAT THE FORGER â€” Deployment

## Vercel

The production project is linked to aneeshambati1/Game with main as its production branch.

- Framework: Vite
- Install: bun install --frozen-lockfile
- Build: bun run build
- Output: dist
- Node.js: 24.x

The build creates src/data/runtime-media.json from files actually present in public/. The source catalogues remain intact; only playable entries with local assets are activated. This avoids broken rounds while missing source files are recovered.

## Optional live Gemini challenges

Set GEMINI_API_KEY in Vercel Project Settings â†’ Environment Variables for Preview and Production. Without it, /api/challenge/chat and AI /api/challenge/wiki respond with a clear 503; the game continues using its bundled, curated rounds. Never expose this key in a VITE_ variable or client-side source.

## Firebase

The client config is in firebase-applet-config.json. Before enabling community sign-in on a new production hostname:

1. Add the production hostname to Firebase Authentication â†’ Settings â†’ Authorized domains.
2. Confirm Google sign-in is enabled for the configured Firebase project.
3. Deploy Firestore rules for the named database with firebase deploy --only firestore:rules.

The deploy command requires an authenticated Firebase CLI session with permission to update the configured project. This repository does not contain service-account credentials.

## Known product limitation

Community submission documents currently include their isA¶»§q«^