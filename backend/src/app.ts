import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { getDb } from './db/database.js';
import {
  buildAniListAuthorizeUrl,
  deleteAniListEntry,
  exchangeAniListCode,
  getAniListViewer,
  saveAniListEntry,
} from './providers/anilist.js';
import { loginKitsuWithPassword } from './providers/kitsu.js';
import {
  buildMalAuthorizeUrl,
  deleteMalListStatus,
  exchangeMalCode,
  getMalUserProfile,
  updateMalListStatus,
} from './providers/mal.js';
import { normalizeUnifiedStatus } from './providers/statusMap.js';
import {
  isAllowedArtworkUrl,
  resolveAnimeArtwork,
} from './services/artworkResolver.js';
import {
  getCanonicalAnimeDetails,
  getHomeDiscoveryFeed,
  unifiedSearchAnime,
} from './services/catalogService.js';
import {
  addAnimeComment,
  deleteLibraryEntry,
  getAnimeComments,
  getUserLibrary,
  getWatchHistory,
  upsertLibraryEntry,
} from './services/libraryService.js';
import {
  disconnectProvider,
  exportToProvider,
  getPendingConflicts,
  getProviderConnections,
  getSyncConflictPolicy,
  getSyncHistory,
  getValidProviderToken,
  importFromProvider,
  resolveConflict,
  saveProviderConnection,
  setSyncConflictPolicy,
  syncProviderBidirectional,
} from './services/syncService.js';
import type { ProviderId, UnifiedWatchStatus } from './types/domain.js';
import { generateOAuthState } from './utils/crypto.js';

const USER_ID = 'default-user';

export function createApp() {
  getDb();
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'kairos-liquid-ai',
      timestamp: new Date().toISOString(),
      providers: getProviderConnections(USER_ID),
    });
  });

  // Home Discovery Feed
  app.get('/api/home', async (_req, res) => {
    try {
      const feed = await getHomeDiscoveryFeed();
      res.json(feed);
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  // Discover / Browse / Filter
  app.get('/api/discover', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
      const season = typeof req.query.season === 'string' ? req.query.season : undefined;
      const year = req.query.year ? Number(req.query.year) : undefined;
      const format = typeof req.query.format === 'string' ? req.query.format : undefined;
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';
      const page = req.query.page ? Number(req.query.page) : 1;
      const perPage = req.query.perPage ? Number(req.query.perPage) : 20;

      const items = await unifiedSearchAnime({
        query: q,
        genre,
        season,
        year: Number.isNaN(year) ? undefined : year,
        format,
        sort,
        page,
        perPage,
      });
      res.json({ items });
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  // Unified Multi-Provider Search
  app.get('/api/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
      const format = typeof req.query.format === 'string' ? req.query.format : undefined;
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';
      const page = req.query.page ? Number(req.query.page) : 1;

      const items = await unifiedSearchAnime({ query: q, genre, format, sort, page, perPage: 20 });
      res.json({ items });
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  // Anime Details + Artwork Resolution
  app.get('/api/anime/:id', async (req, res) => {
    try {
      const anime = await getCanonicalAnimeDetails(req.params.id, { enrichArtwork: true });
      if (!anime) {
        res.status(404).json({ error: 'Anime not found' });
        return;
      }
      const comments = getAnimeComments(anime.id);
      const libraryEntry = getUserLibrary(USER_ID).find((e) => e.animeId === anime.id) ?? null;
      res.json({ anime, comments, libraryEntry });
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.post('/api/anime/:id/comments', (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Comment text is required' });
      return;
    }
    const comment = addAnimeComment(USER_ID, req.params.id, text, req.body?.author);
    res.status(201).json({ comment });
  });

  // Artwork Resolver & CORS-Safe Image Proxy
  app.get('/api/artwork/resolve/:id', async (req, res) => {
    try {
      const anime = await getCanonicalAnimeDetails(req.params.id, { enrichArtwork: true });
      if (!anime) {
        res.status(404).json({ error: 'Anime not found' });
        return;
      }
      const artwork = await resolveAnimeArtwork(anime, { probeDimensions: true });
      res.json({ artwork });
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.get('/api/artwork/proxy', async (req, res) => {
    const url = typeof req.query.url === 'string' ? req.query.url : '';
    if (!isAllowedArtworkUrl(url)) {
      res.status(400).json({ error: 'Artwork URL host is not allowlisted' });
      return;
    }
    try {
      const upstream = await fetch(url);
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'Upstream image failed' });
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(415).json({ error: 'Upstream resource is not an image' });
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(buf);
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  // Unified Library & Tracking
  app.get('/api/library', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const favouriteOnly = req.query.favouriteOnly === 'true';
    const customList = typeof req.query.customList === 'string' ? req.query.customList : undefined;
    const sort = (typeof req.query.sort === 'string' ? req.query.sort : 'updated') as
      | 'updated'
      | 'score'
      | 'title'
      | 'progress';

    const items = getUserLibrary(USER_ID, { status, favouriteOnly, customList, sort });
    const history = getWatchHistory(USER_ID, 30);
    res.json({ items, history });
  });

  app.put('/api/library/:animeId', async (req, res) => {
    try {
      const body = req.body ?? {};
      const entry = await upsertLibraryEntry(USER_ID, {
        animeId: req.params.animeId,
        status: body.status ? normalizeUnifiedStatus(body.status) : undefined,
        watchedEpisodes:
          body.watchedEpisodes !== undefined ? Number(body.watchedEpisodes) : undefined,
        personalRating:
          body.personalRating !== undefined
            ? body.personalRating === null
              ? null
              : Number(body.personalRating)
            : undefined,
        isFavourite: body.isFavourite !== undefined ? Boolean(body.isFavourite) : undefined,
        startDate: body.startDate !== undefined ? body.startDate : undefined,
        finishDate: body.finishDate !== undefined ? body.finishDate : undefined,
        notes: body.notes !== undefined ? String(body.notes) : undefined,
        customLists: Array.isArray(body.customLists) ? body.customLists : undefined,
        toggleCustomList:
          typeof body.toggleCustomList === 'string' ? body.toggleCustomList : undefined,
      });

      // Best-effort push to connected providers when autoPush is requested
      const pushWarnings: string[] = [];
      if (body.autoPush) {
        const connections = getProviderConnections(USER_ID).filter((c) => c.connected);
        for (const conn of connections) {
          try {
            const { accessToken } = await getValidProviderToken(USER_ID, conn.provider);
            if (conn.provider === 'anilist' && entry.anime.externalIds.anilist) {
              const saved = await saveAniListEntry(accessToken, {
                mediaId: entry.anime.externalIds.anilist,
                status: entry.status,
                progress: entry.watchedEpisodes,
                score: entry.personalRating,
                notes: entry.notes,
                startDate: entry.startDate,
                finishDate: entry.finishDate,
              });
              getDb()
                .prepare('UPDATE library_entries SET anilist_entry_id = ?, last_synced_at = ? WHERE id = ?')
                .run(saved.entryId, new Date().toISOString(), entry.id);
            } else if (conn.provider === 'mal' && entry.anime.externalIds.mal) {
              await updateMalListStatus(accessToken, entry.anime.externalIds.mal, {
                status: entry.status,
                watchedEpisodes: entry.watchedEpisodes,
                score: entry.personalRating,
                notes: entry.notes,
                startDate: entry.startDate,
                finishDate: entry.finishDate,
              });
            }
          } catch (syncErr) {
            pushWarnings.push(`${conn.displayName}: ${(syncErr as Error).message}`);
          }
        }
      }

      res.json({ entry, pushWarnings });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/library/:animeId', async (req, res) => {
    const existing = getUserLibrary(USER_ID).find((e) => e.animeId === req.params.animeId);
    const deleted = deleteLibraryEntry(USER_ID, req.params.animeId);
    if (existing && req.query.syncRemote === 'true') {
      const connections = getProviderConnections(USER_ID).filter((c) => c.connected);
      for (const conn of connections) {
        try {
          const { accessToken } = await getValidProviderToken(USER_ID, conn.provider);
          if (conn.provider === 'anilist' && existing.anilistEntryId) {
            await deleteAniListEntry(accessToken, existing.anilistEntryId);
          } else if (conn.provider === 'mal' && existing.anime.externalIds.mal) {
            await deleteMalListStatus(accessToken, existing.anime.externalIds.mal);
          }
        } catch {
          // ignore remote delete failure after local delete
        }
      }
    }
    res.json({ deleted });
  });

  app.get('/api/library/export', (_req, res) => {
    const items = getUserLibrary(USER_ID);
    res.json({
      exportedAt: new Date().toISOString(),
      version: 1,
      entries: items.map((i) => ({
        animeId: i.animeId,
        externalIds: i.anime.externalIds,
        title: i.anime.title,
        status: i.status,
        watchedEpisodes: i.watchedEpisodes,
        totalEpisodes: i.totalEpisodes,
        personalRating: i.personalRating,
        isFavourite: i.isFavourite,
        startDate: i.startDate,
        finishDate: i.finishDate,
        notes: i.notes,
        customLists: i.customLists,
      })),
    });
  });

  app.post('/api/library/import', async (req, res) => {
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    let imported = 0;
    let skipped = 0;
    for (const raw of entries) {
      try {
        const targetId =
          raw.animeId ||
          (raw.externalIds?.anilist ? `al-${raw.externalIds.anilist}` : null) ||
          (raw.externalIds?.mal ? `mal-${raw.externalIds.mal}` : null) ||
          (raw.externalIds?.kitsu ? `kt-${raw.externalIds.kitsu}` : null);
        if (!targetId) {
          skipped++;
          continue;
        }
        await upsertLibraryEntry(USER_ID, {
          animeId: String(targetId),
          status: raw.status as UnifiedWatchStatus,
          watchedEpisodes: Number(raw.watchedEpisodes ?? 0),
          personalRating: raw.personalRating ?? null,
          isFavourite: Boolean(raw.isFavourite),
          startDate: raw.startDate ?? null,
          finishDate: raw.finishDate ?? null,
          notes: raw.notes ?? '',
          customLists: Array.isArray(raw.customLists) ? raw.customLists : undefined,
        });
        imported++;
      } catch {
        skipped++;
      }
    }
    res.json({ imported, skipped });
  });

  // Providers, OAuth, Sync, & Conflicts
  app.get('/api/providers', (_req, res) => {
    res.json({
      providers: getProviderConnections(USER_ID),
      policy: getSyncConflictPolicy(USER_ID),
      conflicts: getPendingConflicts(USER_ID),
      syncHistory: getSyncHistory(USER_ID),
    });
  });

  app.put('/api/providers/policy', (req, res) => {
    const policy = req.body?.policy;
    if (policy !== 'ask' && policy !== 'prefer_local' && policy !== 'prefer_remote') {
      res.status(400).json({ error: 'Invalid policy. Use ask, prefer_local, or prefer_remote' });
      return;
    }
    res.json({ policy: setSyncConflictPolicy(USER_ID, policy) });
  });

  app.get('/api/auth/anilist/start', (req, res) => {
    if (!config.anilist.clientId || !config.anilist.clientSecret) {
      res.status(400).json({
        error: 'ANILIST_CLIENT_ID and ANILIST_CLIENT_SECRET must be set in backend/.env',
      });
      return;
    }
    const state = generateOAuthState();
    const now = Date.now();
    getDb()
      .prepare(
        `INSERT INTO oauth_states (state, user_id, provider, redirect_uri, created_at, expires_at)
         VALUES (?, ?, 'anilist', ?, ?, ?)`,
      )
      .run(state, USER_ID, config.anilist.redirectUri, now, now + 10 * 60 * 1000);

    const authorizeUrl = buildAniListAuthorizeUrl(state);
    if (req.query.redirect === '1') {
      res.redirect(authorizeUrl);
      return;
    }
    res.json({ authorizeUrl });
  });

  app.get('/api/auth/anilist/callback', async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const db = getDb();
    const row = db
      .prepare('SELECT * FROM oauth_states WHERE state = ? AND provider = ?')
      .get(state, 'anilist') as { expires_at: number } | undefined;

    if (!code || !row || Date.now() > row.expires_at) {
      res.status(400).send('Invalid or expired AniList OAuth state.');
      return;
    }
    db.prepare('DELETE FROM oauth_states WHERE state = ?').run(state);

    try {
      const tok = await exchangeAniListCode(code);
      const viewer = await getAniListViewer(tok.accessToken);
      saveProviderConnection(USER_ID, 'anilist', {
        externalUserId: String(viewer.id),
        externalUsername: viewer.name,
        accessToken: tok.accessToken,
        refreshToken: tok.refreshToken,
        expiresInSeconds: tok.expiresIn,
      });
      if (req.headers.accept?.includes('application/json')) {
        res.json({ ok: true, provider: 'anilist', username: viewer.name });
        return;
      }
      res.redirect(`${config.frontendUrl}/?auth=anilist&status=connected`);
    } catch (err) {
      res.status(502).send(`AniList OAuth callback failed: ${(err as Error).message}`);
    }
  });

  app.get('/api/auth/mal/start', (req, res) => {
    if (!config.mal.clientId) {
      res.status(400).json({ error: 'MAL_CLIENT_ID must be set in backend/.env' });
      return;
    }
    const state = generateOAuthState();
    const codeVerifier = crypto.randomBytes(48).toString('base64url');
    const now = Date.now();
    getDb()
      .prepare(
        `INSERT INTO oauth_states (state, user_id, provider, code_verifier, redirect_uri, created_at, expires_at)
         VALUES (?, ?, 'mal', ?, ?, ?, ?)`,
      )
      .run(state, USER_ID, codeVerifier, config.mal.redirectUri, now, now + 10 * 60 * 1000);

    const authorizeUrl = buildMalAuthorizeUrl(state, codeVerifier);
    if (req.query.redirect === '1') {
      res.redirect(authorizeUrl);
      return;
    }
    res.json({ authorizeUrl });
  });

  app.get('/api/auth/mal/callback', async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const db = getDb();
    const row = db
      .prepare('SELECT * FROM oauth_states WHERE state = ? AND provider = ?')
      .get(state, 'mal') as { code_verifier: string; expires_at: number } | undefined;

    if (!code || !row || Date.now() > row.expires_at) {
      res.status(400).send('Invalid or expired MAL OAuth state.');
      return;
    }
    db.prepare('DELETE FROM oauth_states WHERE state = ?').run(state);

    try {
      const tok = await exchangeMalCode(code, row.code_verifier);
      const profile = await getMalUserProfile(tok.accessToken);
      saveProviderConnection(USER_ID, 'mal', {
        externalUserId: String(profile.id),
        externalUsername: profile.name,
        accessToken: tok.accessToken,
        refreshToken: tok.refreshToken,
        expiresInSeconds: tok.expiresIn,
      });
      if (req.headers.accept?.includes('application/json')) {
        res.json({ ok: true, provider: 'mal', username: profile.name });
        return;
      }
      res.redirect(`${config.frontendUrl}/?auth=mal&status=connected`);
    } catch (err) {
      res.status(502).send(`MAL OAuth callback failed: ${(err as Error).message}`);
    }
  });

  app.post('/api/auth/kitsu/login', async (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      res.status(400).json({ error: 'Kitsu username/email and password are required' });
      return;
    }
    try {
      const auth = await loginKitsuWithPassword(username, password);
      saveProviderConnection(USER_ID, 'kitsu', {
        externalUserId: auth.userId,
        externalUsername: auth.username,
        accessToken: auth.accessToken,
        refreshToken: auth.refreshToken,
        expiresInSeconds: auth.expiresIn,
      });
      res.json({ ok: true, provider: 'kitsu', username: auth.username });
    } catch (err) {
      res.status(401).json({ error: (err as Error).message });
    }
  });

  app.post('/api/providers/:provider/disconnect', (req, res) => {
    const provider = req.params.provider as ProviderId;
    if (provider !== 'anilist' && provider !== 'mal' && provider !== 'kitsu') {
      res.status(400).json({ error: 'Unsupported provider' });
      return;
    }
    disconnectProvider(USER_ID, provider);
    res.json({ ok: true, providers: getProviderConnections(USER_ID) });
  });

  app.post('/api/sync/:provider', async (req, res) => {
    const provider = req.params.provider as ProviderId;
    if (provider !== 'anilist' && provider !== 'mal' && provider !== 'kitsu') {
      res.status(400).json({ error: 'Unsupported provider' });
      return;
    }
    const direction = (req.body?.direction as string) || 'bidirectional';
    try {
      let summary;
      if (direction === 'import') {
        summary = await importFromProvider(USER_ID, provider);
      } else if (direction === 'export') {
        summary = await exportToProvider(USER_ID, provider);
      } else {
        summary = await syncProviderBidirectional(USER_ID, provider);
      }
      res.json({
        ok: true,
        summary,
        providers: getProviderConnections(USER_ID),
        conflicts: getPendingConflicts(USER_ID),
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/sync', async (_req, res) => {
    const connected = getProviderConnections(USER_ID).filter((c) => c.connected);
    const results = [];
    for (const c of connected) {
      try {
        results.push(await syncProviderBidirectional(USER_ID, c.provider));
      } catch (err) {
        results.push({ provider: c.provider, error: (err as Error).message });
      }
    }
    res.json({
      ok: true,
      results,
      providers: getProviderConnections(USER_ID),
      conflicts: getPendingConflicts(USER_ID),
    });
  });

  app.get('/api/sync/conflicts', (_req, res) => {
    res.json({ conflicts: getPendingConflicts(USER_ID) });
  });

  app.post('/api/sync/conflicts/:id/resolve', async (req, res) => {
    const choice = req.body?.choice;
    if (choice !== 'keep_local' && choice !== 'keep_remote' && choice !== 'merge') {
      res.status(400).json({ error: 'choice must be keep_local, keep_remote, or merge' });
      return;
    }
    try {
      const resolved = await resolveConflict(USER_ID, req.params.id, choice);
      res.json({ ok: true, resolved, conflicts: getPendingConflicts(USER_ID) });
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  return app;
}
