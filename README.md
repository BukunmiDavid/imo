# ìmọ̀

Offline-first JAMB UTME practice for Android. 2,847 questions across 13 subjects,
timed papers, instant scoring, review, per-student progress on a shared phone, and
one earned brain-break game. No account, no sign-in, no network needed to practise.

The app stores everything in a local SQLite database on the device. Names, schools
and answers never leave the phone.

## Repository layout

```
src/                Expo Router app (React Native, Android + web)
src/db/             SQLite schema and repositories
src/lib/            packs, scoring, formatting, dialogs
assets/             icon, splash, question packs
tools/pipeline/     question-pack build and QA pipeline
landing/            static marketing site served by Render
render.yaml         Render blueprint for the landing site
```

## Run the app

```bash
npm install
npm run web          # browser preview
npm run typecheck
npm run lint
npm test
```

Android device build: `npm run android` (needs JDK 17 and the Android SDK).

## Build a signed release APK

Release builds are signed with the permanent `imo` keystore. Credentials are read
from environment variables and never committed:

```powershell
$env:IMO_KEYSTORE_FILE       = "C:\Users\JORC\.imo-secrets\imo-release.keystore"
$env:IMO_KEYSTORE_PASSWORD   = "<store password>"
$env:IMO_KEY_ALIAS           = "imo"
$env:IMO_KEY_PASSWORD        = "<key password>"
powershell -File tools/build-release.ps1
```

The script copies the project to a short build root (`C:\i` by default) because
CMake object paths exceed the Windows path limit under `C:\Users\...\Projects\...`,
then produces `dist/imo-<version>.apk` and prints its SHA-256.

Publish the APK as a GitHub Release asset named `imo-<version>.apk`; the landing
page links to that exact filename.

## Landing page

`landing/` is plain HTML, CSS and one small script, published by Render as a
static site (`render.yaml`, publish path `./landing`).

- The stats bar shows a live **total downloads** count summed across all GitHub
  Releases (`releases[].assets[].download_count`), cached in `localStorage` for
  five minutes, with Shields.io as a fallback. The page never invents or
  optimistically increments the number.
- Every download button opens a dialog with the questions built into the page
  (full name, email and city/state required; WhatsApp number and school
  optional, matching the Google Form). The
  **Proceed to download** button validates the answers, posts them to the
  linked Google Form's `formResponse` endpoint via a hidden iframe (so rows
  land in the same linked Sheet), stores `imo_download_unlocked=1` in
  `localStorage` and starts the APK download. Repeat downloads on that browser
  skip the form. The APK itself stays public on GitHub Releases (soft gate).
  Entry IDs live in `FORM_ENTRIES` in `landing/script.js`; if a question is
  recreated in Google Forms, update its ID there. The School question must be
  a short-answer question in Google Forms for school names to be recorded.
- `landing/privacy.html` explains what the form collects and how to request
  deletion via the repository's GitHub Issues.
- The form is owned by the project owner and can be edited in Google Forms
  without redeploying the site.
