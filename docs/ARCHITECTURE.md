# KAIROS · LIQUID AI — Design & Architecture

Derived from Figma design project **LIQUID AI — Next-Gen Anime Platform** (`Y7vHmA8ZO0ctUm3yekPyql`) and upgraded with **LIQUID AI 2.0** physical glass materials and Material 3 Expressive geometry.

## 1. Visual Language & Tokens
- **Dark Foundation (Obsidian):** `#06080E` canvas, `#0B101B` base sheet, `#12192A` elevated card, `#1C253B` interactive pill, `#F6F8FC` pearl ink, `#22D3EE` bioluminescent cyan.
- **Light Parity (Silk Pearl):** `#F6F8FC` canvas, `#ECF0F7` surface, `#DBE2F0` elevated surface, `#0D121F` obsidian ink, `#0891B2` deep cyan.
- **3-Level Physical Liquid Glass:**
  - **Level 1 — Clear Glass:** High-transparency surface with crisp 1px specular rim (`rgba(255,255,255,0.28)` top edge) for floating action buttons and badges.
  - **Level 2 — Frosted Glass:** Medium-opacity surface with 28px backdrop blur and top specular reflection for navigation docks, search bars, and interactive cards.
  - **Level 3 — Dense Liquid Glass:** Elevated surface with 40px backdrop blur and inner glow for floating navigation rails, detail switchers, and modal sheets.

## 2. Signature Feature — Artwork-Based Colour Extraction
Both the Web and Android implementations extract dominant and vibrant hues directly from the anime artwork pixels (not hardcoded):
- **Web (`web/src/utils/artworkColorExtractor.ts`):** Offscreen HTML5 `<canvas>` pixel sampler (`64x64`), filtering near-black/near-white noise and clustering into 24 HSL hue buckets weighted by saturation & mid-tone luminance to derive:
  - `ambientBg` (deep tinted canvas)
  - `ambientSurface` (layered card surface)
  - `accent` (high-contrast vibrant highlight)
  - `secondaryRim` & 4 live palette swatches
- **Android (`android/.../ui/theme/ArtworkColorExtractor.kt`):** Decodes drawable `Bitmap` resources (`64x64` sampled) and performs the same HSL-weighted hue-bucket quantization via `ColorUtils.RGBToHSL` / `HSLToColor`, smoothly crossfading UI surfaces with `animateColorAsState`.

## 3. Expressive Material 3 Geometry
- **Scalloped Score Badge:** 12-lobe scalloped polygon framing the anime rating (`9.2`, `8.9`, `9.1`, `8.5`).
- **Wavy Progress Bar:** Continuous sine-wave progress stroke representing watched episodes (`watched / total`).
- **Floating Navigation:** Desktop Spatial Glass Rail + Top Bar (`>= 960px`) and Mobile Floating Liquid Dock (`< 960px`), plus a floating `Info / Episodes / Watch / Comments` switcher on the Anime Detail screen.
