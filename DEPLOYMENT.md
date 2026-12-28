# Deployment Guide — HipSafe Workout Tracker

Three steps: develop locally → preview the production build locally → deploy to Firebase Hosting.

## 0. One-time prerequisites

- Node.js 18+ and npm installed.
- `.env.local` in the project root with the 7 Firebase variables (copy `.env.example` and fill in the values from Firebase Console → Project settings → Your apps):
  ```
  VITE_FIREBASE_API_KEY=...
  VITE_FIREBASE_AUTH_DOMAIN=...
  VITE_FIREBASE_PROJECT_ID=telosworkout
  VITE_FIREBASE_STORAGE_BUCKET=...
  VITE_FIREBASE_MESSAGING_SENDER_ID=...
  VITE_FIREBASE_APP_ID=...
  VITE_FIREBASE_MEASUREMENT_ID=...
  ```
- Firebase CLI installed and signed in (one-time):
  ```sh
  npm install -g firebase-tools
  firebase login
  ```
  The target project (`telosworkout`) is already configured in `.firebaserc` — no `firebase init` needed.

## 1. Local development

```sh
npm install        # first time or after dependency changes
npm run dev        # → http://localhost:5173
```

- Hot reload is on; the service worker is deliberately **disabled in dev** (and unregistered by `src/main.tsx`) so caching never hides your changes.
- Device preview portal: open `http://localhost:5173/?preview=1` to view desktop/tablet/mobile side by side.

## 2. Local production preview (test before deploying)

```sh
npm run build      # runs tsc type-check + vite build → dist/
npm run preview    # serves dist/ at http://localhost:4173
```

This is the exact bundle that will go live — the service worker is active here, so you can test PWA install and offline behaviour. Note: `.env.local` values are **baked in at build time**; if you change them, rebuild.

Alternative (serves through Firebase's hosting emulator, closest to prod):

```sh
firebase serve --only hosting
```

## 3. Deploy to production

```sh
npm run build
firebase deploy --only hosting
```

The CLI prints the live URL when done (the `telosworkout` Firebase Hosting site). Deploys are atomic — the previous version stays live until the new one is fully uploaded.

### After deploying

- Browsers check for a new version each time the app opens (`Cache-Control: no-cache` in `firebase.json`), so closing and reopening the app picks up a deploy. Files in `assets/` have a content hash in their names, so they can be cached.
- Roll back if needed: Firebase Console → Hosting → Release history → "Rollback".

## Troubleshooting

| Symptom | Fix |
|---|---|
| Blank page / "Firebase setup missing" banner | `.env.local` missing or incomplete — recreate from `.env.example`, then rebuild |
| Old UI showing after deploy | Service-worker cache — hard refresh; check the cache name was bumped in `public/sw.js` |
| `firebase: command not found` | `npm install -g firebase-tools` |
| Deploying to wrong project | `firebase use telosworkout` |
| Google sign-in fails on a new domain | Add the domain in Firebase Console → Authentication → Settings → Authorized domains |
