# KAIROS

> **About:** **KAIROS** is a next-generation anime discovery, tracking, and atmospheric streaming platform built with **Liquid Glass UI** and **Material 3 Expressive** geometry across **Web (React + TypeScript)** and **Android (Kotlin + Jetpack Compose)**. Every anime dynamically extracts its dominant and vibrant palette from the artwork itself to illuminate the interface.

---

## Highlights

- **Artwork-Driven Atmosphere Extraction:**
  - **Web:** Offscreen HTML5 `<canvas>` HSL-weighted pixel quantizer ([artworkColorExtractor.ts](web/src/utils/artworkColorExtractor.ts)) + an interactive **Live Artwork Color Extractor Lab** inside Settings.
  - **Android:** Real `Bitmap` pixel sampler ([ArtworkColorExtractor.kt](android/app/src/main/java/com/kairos/liquidai/ui/theme/ArtworkColorExtractor.kt)) with smooth `animateColorAsState` backdrop crossfades.
- **3-Level Physical Liquid Glass Material System:** Clear Glass (Level 1), Frosted Glass (Level 2), and Dense Liquid Glass (Level 3) with specular top-edge highlights, directional rims, and organic morphing ambient blobs.
- **Material 3 Expressive Geometry:** 12-lobe Scalloped Score Badge, continuous sine-wave Wavy Episode Progress Bar, Floating Mobile Liquid Dock, and Desktop Spatial Glass Rail.
- **Obsidian Dark & Silk Pearl Light Parity:** Full theme switching with high-contrast telemetry, persistent watchlist/history (`localStorage` on Web, `SharedPreferences` on Android), Discover charts, faceted Search, and interactive `Info / Episodes / Watch / Comments` detail switcher.

---

## Repository Layout

```text
KAIROS
├── backend/                  # Node.js + TypeScript + SQLite API, OAuth2/PKCE, Artwork & Sync Engine
├── android/                  # Kotlin + Jetpack Compose + Material 3 Expressive Android app
├── web/                      # Vite + React + TypeScript responsive Desktop & Mobile Web app
├── design-assets/            # Original anime artworks, Figma state, and verification renders
├── docs/                     # Architecture notes, API credential setup (SETUP.md), and screenshots
├── .github/workflows/        # Automated GitHub Release workflow (Web dist + Android APK)
└── README.md
```

---

## Setup & Run

See [docs/SETUP.md](docs/SETUP.md) for full API credential instructions (AniList, MyAnimeList PKCE, Kitsu, TMDB).

### Backend (`backend/`)
```powershell
cd backend
npm install
copy .env.example .env
npm run dev      # Starts API on http://localhost:8787
npm test         # Run backend unit & integration tests
```

### Web (`web/`)
```powershell
cd web
npm install
npm run dev      # Local dev server
npm run build    # TypeScript check + production bundle
npm run preview  # Serve production build
```

### Android (`android/`)
Requires Android SDK (`compileSdk 36`, `minSdk 26`, `targetSdk 36`) and JDK 17+:
```powershell
cd android
.\gradlew :app:assembleDebug
```
Or open `android/` in **Android Studio** and run directly. A pre-built debug APK is included at `android/apk/kairos-liquid-ai-debug.apk`.
