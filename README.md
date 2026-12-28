# Hip-Safe Fitness Tracker PWA with Firebase Sync

A React + Vite progressive web app for tracking workouts, core work, hip recovery, weekly metrics, and progress across devices.

## What is included
- Local autosave in the browser
- Versioned storage: data format v4, under the original `hipsafe-fitness-tracker-v2` key so existing data is kept
- Google sign-in with Firebase Auth
- Remote sync to Cloud Firestore
- Firebase Hosting config
- Export backup to JSON
- Import restore from JSON
- Safe reset of local device data
- Offline support via service worker
- Installable PWA manifest

## Sync model
- Browser storage is always saved first on each device.
- Each device remembers what it last synced, and compares the device and cloud copies on sign-in, when the app regains focus, and when the connection returns.
- If only one copy changed, that copy is used.
- If both hold the same workouts but whole weeks apart, the cloud's dates are used. Early versions stored no save date, so old device data could be re-dated.
- If both changed, the app asks which to keep. The other copy is stored on the device (last 3) and can be exported from the account menu.
- Uploads run in a transaction, so a device can't overwrite changes it hasn't seen.
- Copies are kept or replaced whole; individual workouts are not merged.

## Before first deploy in Firebase Console
1. Enable **Authentication > Google**.
2. Add your hosting domain to **Authentication > Settings > Authorised domains**.
3. Create **Cloud Firestore** in production or test mode.
4. Publish the included `firestore.rules`.

## Local run
```bash
npm install
cp .env.example .env.local
# fill in your Firebase values
npm run dev
```

Preview portal:
```bash
# after npm run dev
open http://localhost:5173/?preview=1
```

## Tests
```bash
npm test
```

To try sign-in and sync without touching production (needs Java):
```bash
firebase emulators:start --only auth,firestore --project demo-telos
# in a second terminal
VITE_USE_EMULATORS=1 VITE_FIREBASE_PROJECT_ID=demo-telos npm run dev
```

## Build
```bash
npm install
npm run build
npm run preview
```

## Firebase deploy
Install the CLI once:
```bash
npm install -g firebase-tools
```

Log in and select the project:
```bash
firebase login
firebase use telosworkout
```

Deploy Firestore rules:
```bash
firebase deploy --only firestore:rules
```

Deploy hosting:
```bash
npm run build
firebase deploy --only hosting
```

## Important note
Firebase web config is now read from local Vite env vars instead of tracked source files. You still control the actual Firebase project, Auth settings, Firestore creation, rules deployment, and hosting deployment.
