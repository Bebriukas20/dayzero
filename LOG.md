# Build Log — Kcal & Lift PWA

## 2026-12-20 — v1 Local Build & Verification
- Scaffolded Vite + React 19 + TypeScript + Tailwind CSS v4 + Lucide icons PWA at `/home/box/shared/code/fitness-diet-pwa/`.
- Added iPhone PWA manifest, custom 180/192/512 PNG icons + SVG icon, Apple home-screen meta tags, safe-area padding, and minimal app-shell service worker.
- Implemented clean `StorageAdapter` (`LocalStorageAdapter`) with schema-validated JSON export/import.
- Implemented Food & Daily Log tab: day switcher, high-contrast remaining kcal/macro instrument card, Open Food Facts barcode + text search modal, Gemini Flash nutrition-label photo scanner with client-side 1000px JPEG resize, manual/saved food entry, and inline AI "What should I eat?" coach with 1-tap logging.
- Implemented Gym Progress tab: workout session logger with automatic previous-session reference strip, Epley 1RM calculation, PR tiles, SVG progression chart, and session history.
- Implemented Settings tab: daily targets, masked Gemini API key input, JSON backup export/import, and 2-step clear data.
- Added GitHub Pages deployment workflow (`.github/workflows/deploy.yml`) and initialized local git repo on `main` (not pushed/published).

## 2026-12-20 — v1.1 Bugfix (Gemini model, barcode grams, Norwegian labels)
- Gemini: switched to `gemini-3.5-flash-lite` (2.5-flash closed to new keys); key sent in `x-goog-api-key` header instead of URL; thought parts ignored. Verified live with Mantas's key: label scan + coach both return valid JSON; CORS from bebriukas20.github.io allowed.
- Label prompt handles Norwegian/Lithuanian/EU labels, decimal commas, kJ->kcal, English product name. Coach replies in English with foods from Kiwi/Rema 1000/Coop/Extra/Spar.
- Barcode/grams: all number fields are now comma-safe text inputs (iOS Norwegian keypad types "150,5", which type=number turned into an empty value -> 0 g -> disabled Log button). Open Food Facts string/comma nutrients ("1,2") no longer become 0. Confirm sheet is a noValidate form with a sticky Log button; scanner success callback handled once.
- Gym weight inputs accept "82,5". Service worker cache bumped to v2.
- Tests: 13 unit tests, Playwright E2E `e2e/barcode_flow.py` (390x844). Untracked tsconfig.tsbuildinfo.
