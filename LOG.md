# Build Log — Kcal & Lift PWA

## 2026-12-20 — v1 Local Build & Verification
- Scaffolded Vite + React 19 + TypeScript + Tailwind CSS v4 + Lucide icons PWA at `/home/box/shared/code/fitness-diet-pwa/`.
- Added iPhone PWA manifest, custom 180/192/512 PNG icons + SVG icon, Apple home-screen meta tags, safe-area padding, and minimal app-shell service worker.
- Implemented clean `StorageAdapter` (`LocalStorageAdapter`) with schema-validated JSON export/import.
- Implemented Food & Daily Log tab: day switcher, high-contrast remaining kcal/macro instrument card, Open Food Facts barcode + text search modal, Gemini Flash nutrition-label photo scanner with client-side 1000px JPEG resize, manual/saved food entry, and inline AI "What should I eat?" coach with 1-tap logging.
- Implemented Gym Progress tab: workout session logger with automatic previous-session reference strip, Epley 1RM calculation, PR tiles, SVG progression chart, and session history.
- Implemented Settings tab: daily targets, masked Gemini API key input, JSON backup export/import, and 2-step clear data.
- Added GitHub Pages deployment workflow (`.github/workflows/deploy.yml`) and initialized local git repo on `main` (not pushed/published).
