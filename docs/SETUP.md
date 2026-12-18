# KAIROS · LIQUID AI — Backend, API & Platform Setup Guide

## 1. Architecture Overview

KAIROS / LIQUID AI runs a unified TypeScript + Node.js + SQLite backend (`backend/`) serving both the **Web (`web/`)** and **Android (`android/`)** Liquid Glass clients:

- **Primary Anime Metadata & Sync:** AniList GraphQL (`https://graphql.anilist.co`, OAuth 2.0)
- **Secondary Providers & Sync:**
  - MyAnimeList API v2 (`https://api.myanimelist.net/v2`, OAuth 2.0 with PKCE `plain`)
  - Kitsu JSON:API (`https://kitsu.io/api/edge`, OAuth 2.0 token grant)
- **Optional Wide Artwork Enrichment:** TMDB API v3 (`TMDB_API_KEY`)
- **Database:** Built-in Node.js SQLite (`node:sqlite`, stored at `backend/data/kairos.db`) with AES-256-GCM encrypted OAuth tokens at rest.

---

## 2. Required & Optional API Credentials (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

```powershell
cd backend
copy .env.example .env
```

### AniList (Required for AniList User List Sync)
Public trending/seasonal/search/details work **without** credentials. For OAuth user login & list sync:
1. Open [AniList Developer Settings](https://anilist.co/settings/developer) → **Create New Client**.
2. Set Redirect URL to:
   `http://localhost:8787/api/auth/anilist/callback`
3. Set in `backend/.env`:
   - `ANILIST_CLIENT_ID=...`
   - `ANILIST_CLIENT_SECRET=...`

### MyAnimeList API v2 (Required for MAL Public API & User Sync)
1. Open [MyAnimeList API Config](https://myanimelist.net/apiconfig) → **Create ID**.
2. Set App Redirect URL to:
   `http://localhost:8787/api/auth/mal/callback`
3. Set in `backend/.env`:
   - `MAL_CLIENT_ID=...`
   - `MAL_CLIENT_SECRET=...` (optional for public client, recommended if issued)

> Note: MyAnimeList API v2 OAuth2 PKCE strictly requires `code_challenge_method=plain`.

### Kitsu (Works Out of the Box)
Public anime search, metadata, genres, categories, episodes, relationships, and external ID mappings work **without** credentials.
To sync a user's Kitsu library, sign in directly inside **Settings → Connected Trackers → Kitsu** (exchanges credentials once for encrypted OAuth2 access/refresh tokens; passwords are never stored).

### TMDB (Optional)
For additional wide 16:9 anime banners and backdrops:
- `TMDB_API_KEY=...`

### Token Encryption Secret
- `KAIROS_ENCRYPTION_KEY=...` (recommended 32+ random characters in production; auto-generates a local key at `backend/data/.local-secret.key` in development).

---

## 3. Running Locally

### 1) Start the Backend (`backend/`)
Requires **Node.js 22+** (verified on Node v24.14.0):
```powershell
cd backend
npm install
npm run build
npm run dev     # Starts http://localhost:8787
```

Run backend test suite:
```powershell
cd backend
npm test
```

### 2) Start the Web App (`web/`)
`web/vite.config.ts` proxies `/api` requests automatically to `http://localhost:8787`.
```powershell
cd web
npm install
npm run dev     # Starts http://localhost:5173
npm run build   # TypeScript check + production bundle
```

### 3) Build & Run Android (`android/`)
- Default backend URL in Android Settings is `http://10.0.2.2:8787` (Android Emulator host loopback).
- On a physical device on the same Wi-Fi, update **Stats & Settings → Backend API URL** to `http://<YOUR_PC_LAN_IP>:8787`.
```powershell
cd android
.\gradlew.bat :app:assembleDebug
```
