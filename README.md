# KAIROS · LIQUID AI (Vapour)

Full-stack responsive **Web** and **Android (Kotlin + Jetpack Compose + Material 3 Expressive)** implementation of the **LIQUID AI — Next-Gen Anime Platform** design (`Y7vHmA8ZO0ctUm3yekPyql`).

## Directory Layout

```text
C:\Users\user\Music\Vapour
├── android/                  # Kotlin + Jetpack Compose + Material 3 Expressive Android app
├── web/                      # Vite + React + TypeScript responsive Desktop & Mobile Web app
├── design-assets/            # Saved Figma artworks, tokens state, and verification captures
├── docs/                     # Architecture notes and verification screenshots
└── README.md
```

## Key Features
- **3-Level Physical Liquid Glass Material System:** Clear Glass (Level 1), Frosted Glass (Level 2), and Dense Liquid Glass (Level 3) with specular highlights, directional rim borders, and layered depth.
- **Signature Artwork-Based Colour Extraction:**
  - Web: Real-time HTML5 `<canvas>` HSL-weighted hue quantization (`web/src/utils/artworkColorExtractor.ts`), including an interactive Custom Artwork Extractor Lab inside Settings.
  - Android: Real `Bitmap` pixel sampler (`android/.../ui/theme/ArtworkColorExtractor.kt`) driving animated backdrop crossfades (`animateColorAsState`), scalloped rating badge rims, and wavy progress bars.
- **Material 3 Expressive Geometry:** Scalloped score badge, wavy episode progress bar, organic morphing liquid aura blobs, and spring motion.
- **Responsive Navigation:** Desktop spatial floating glass rail + top bar (`>= 960px`) and Mobile floating capsule dock (`< 960px`).
- **Interactive Flows:** Home Spotlight & Jump Back In (`+1 EP` quick advance), Trending & Seasonal Discover filters, Faceted Search & Mood Explorer, Signature Anime Detail (`Info`, `Episodes`, `Watch`, `Comments`, Update Progress modal), Watchlist & History (`localStorage` / `SharedPreferences`), Live Watch Telemetry, and Obsidian Dark / Silk Pearl Light theme switching.

## Setup & Run Instructions

### Web Application (`web/`)
```powershell
cd C:\Users\user\Music\Vapour\web
npm install
npm run dev      # Development server
npm run build    # Production typecheck + bundle
npm run preview  # Serve production build locally
```

### Android Application (`android/`)
Requires Android SDK (`compileSdk 36`, `minSdk 26`, `targetSdk 36`) and JDK 17+:
```powershell
cd C:\Users\user\Music\Vapour\android
.\gradlew :app:assembleDebug
```
Or open `C:\Users\user\Music\Vapour\android` directly in **Android Studio** and click **Run**.

A pre-built debug APK verified during compilation is also included at:
`C:\Users\user\Music\Vapour\android\apk\kairos-liquid-ai-debug.apk`
