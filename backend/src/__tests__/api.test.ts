import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { resetDbForTests } from '../db/database.js';
import { deduplicateAnimeList } from '../providers/idMapper.js';
import {
  fromAniListStatus,
  fromKitsuStatus,
  fromMalStatus,
  toAniListStatus,
  toKitsuStatus,
  toMalStatus,
} from '../providers/statusMap.js';
import {
  extractImageDimensionsFromBuffer,
  isAllowedArtworkUrl,
  scoreArtworkCandidate,
} from '../services/artworkResolver.js';
import { saveCanonicalAnime } from '../services/catalogService.js';
import {
  importFromProvider,
  saveProviderConnection,
} from '../services/syncService.js';
import type { CanonicalAnime, UnifiedWatchStatus } from '../types/domain.js';
import { decryptSecret, encryptSecret } from '../utils/crypto.js';

function makeSampleAnime(overrides: Partial<CanonicalAnime> = {}): CanonicalAnime {
  return {
    id: 'al-16498',
    externalIds: { anilist: 16498, mal: 16498, kitsu: 7442 },
    title: 'Attack on Titan',
    romajiTitle: 'Shingeki no Kyojin',
    nativeTitle: '進撃の巨人',
    studio: 'WIT STUDIO',
    studios: ['WIT STUDIO'],
    artwork: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx16498-73IhOXpJZiMF.jpg',
    largeCover: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx16498-73IhOXpJZiMF.jpg',
    bannerImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/16498-8jpFCOcDmneX.jpg',
    artworkProvider: 'anilist',
    alternativeArtworks: [],
    atmosphereKey: 'crimson',
    score: 8.5,
    popularity: 850000,
    popularityRank: 1,
    ratedRank: 69,
    seasonalRank: 1,
    popularityLabel: '850,000 popularity',
    season: 'SPRING 2013',
    seasonYear: 2013,
    format: 'TV',
    airingStatus: 'Finished',
    duration: '24m',
    source: 'Manga',
    totalEpisodes: 25,
    genres: ['Action', 'Drama', 'Fantasy'],
    synopsis: 'Humanity fights Titans behind three concentric walls.',
    episodes: [],
    cast: [],
    relations: [],
    ...overrides,
  };
}

describe('KAIROS Backend Core & API', () => {
  beforeEach(() => {
    resetDbForTests(':memory:');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('encrypts and decrypts OAuth tokens at rest', () => {
    const secret = 'super-secret-oauth-token-12345';
    const enc = encryptSecret(secret);
    expect(enc).toBeTruthy();
    expect(enc).not.toContain(secret);
    expect(decryptSecret(enc)).toBe(secret);
  });

  it('maps all 5 unified watch statuses losslessly across AniList, MAL, and Kitsu', () => {
    const statuses: UnifiedWatchStatus[] = [
      'Watching',
      'Completed',
      'Planning to Watch',
      'On Hold',
      'Dropped',
    ];
    for (const s of statuses) {
      expect(fromAniListStatus(toAniListStatus(s))).toBe(s);
      expect(fromMalStatus(toMalStatus(s))).toBe(s);
      expect(fromKitsuStatus(toKitsuStatus(s))).toBe(s);
    }
  });

  it('enforces artwork host allowlist, parses PNG dimensions, and rejects vertical banners', () => {
    expect(isAllowedArtworkUrl('https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1.jpg')).toBe(true);
    expect(isAllowedArtworkUrl('https://evil.example.com/payload.png')).toBe(false);

    // Minimal valid 24-byte PNG header with 1920x1080 dimensions
    const png = Buffer.alloc(24);
    png[0] = 0x89; png[1] = 0x50; png[2] = 0x4e; png[3] = 0x47;
    png.writeUInt32BE(1920, 16);
    png.writeUInt32BE(1080, 20);
    expect(extractImageDimensionsFromBuffer(png)).toEqual({ width: 1920, height: 1080 });

    const wideBanner = scoreArtworkCandidate({
      provider: 'anilist',
      kind: 'banner',
      url: 'https://s4.anilist.co/banner.jpg',
      width: 1920,
      height: 400,
    });
    const verticalBanner = scoreArtworkCandidate({
      provider: 'anilist',
      kind: 'banner',
      url: 'https://s4.anilist.co/portrait.jpg',
      width: 400,
      height: 600,
    });
    expect(wideBanner).toBeGreaterThan(verticalBanner);
  });

  it('deduplicates anime across providers by external IDs and normalized title', () => {
    const a1 = makeSampleAnime({ id: 'al-16498', externalIds: { anilist: 16498, mal: 16498 } });
    const a2 = makeSampleAnime({ id: 'mal-16498', externalIds: { mal: 16498 } });
    const a3 = makeSampleAnime({ id: 'kt-7442', externalIds: { kitsu: 7442 }, title: 'Attack on Titan' });
    const deduped = deduplicateAnimeList([a1, a2, a3]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].id).toBe('al-16498');
  });

  it('supports unified library CRUD, custom lists, favourites, notes, and JSON import/export', async () => {
    const app = createApp();
    saveCanonicalAnime(makeSampleAnime());

    const putRes = await request(app)
      .put('/api/library/al-16498')
      .send({
        status: 'On Hold',
        watchedEpisodes: 14,
        personalRating: 9.5,
        isFavourite: true,
        notes: 'Rewatching before final season',
        toggleCustomList: 'Sakuga Essentials',
      });

    expect(putRes.status).toBe(200);
    expect(putRes.body.entry.status).toBe('On Hold');
    expect(putRes.body.entry.watchedEpisodes).toBe(14);
    expect(putRes.body.entry.personalRating).toBe(9.5);
    expect(putRes.body.entry.isFavourite).toBe(true);
    expect(putRes.body.entry.customLists).toContain('Sakuga Essentials');

    const listRes = await request(app).get('/api/library?status=On%20Hold&favouriteOnly=true');
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.history.length).toBeGreaterThanOrEqual(1);

    const exportRes = await request(app).get('/api/library/export');
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.entries).toHaveLength(1);

    const delRes = await request(app).delete('/api/library/al-16498');
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);

    const impRes = await request(app)
      .post('/api/library/import')
      .send({ entries: exportRes.body.entries });
    expect(impRes.status).toBe(200);
    expect(impRes.body.imported).toBe(1);
  });

  it('detects sync conflicts instead of silently overwriting local edits and resolves them cleanly', async () => {
    const app = createApp();
    saveCanonicalAnime(makeSampleAnime());

    // Local user watched ep 18
    await request(app).put('/api/library/al-16498').send({
      status: 'Watching',
      watchedEpisodes: 18,
      personalRating: 9,
    });

    // Connect mocked AniList account
    saveProviderConnection('default-user', 'anilist', {
      externalUserId: '42',
      externalUsername: 'TestOtaku',
      accessToken: 'mock-anilist-token',
    });

    // Mock AniList GraphQL response showing remote ep 10 (conflict!)
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            MediaListCollection: {
              lists: [
                {
                  name: 'Watching',
                  entries: [
                    {
                      id: 991,
                      mediaId: 16498,
                      status: 'CURRENT',
                      score: 8,
                      progress: 10,
                      notes: '',
                      updatedAt: Math.floor(Date.now() / 1000) - 3600,
                      media: {
                        id: 16498,
                        idMal: 16498,
                        episodes: 25,
                        title: { romaji: 'Shingeki no Kyojin', english: 'Attack on Titan' },
                        coverImage: { extraLarge: 'https://s4.anilist.co/a.jpg', large: 'https://s4.anilist.co/a.jpg' },
                      },
                    },
                  ],
                },
              ],
            },
            Viewer: { favourites: { anime: { nodes: [] } } },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const impSummary = await importFromProvider('default-user', 'anilist', 'ask');
    expect(impSummary.conflicts).toBe(1);

    const confRes = await request(app).get('/api/sync/conflicts');
    expect(confRes.status).toBe(200);
    expect(confRes.body.conflicts).toHaveLength(1);
    const conflictId = confRes.body.conflicts[0].id;

    // Resolve by keeping local (ep 18)
    const resolveRes = await request(app)
      .post(`/api/sync/conflicts/${conflictId}/resolve`)
      .send({ choice: 'keep_local' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.conflicts).toHaveLength(0);

    const libRes = await request(app).get('/api/library');
    expect(libRes.body.items[0].watchedEpisodes).toBe(18);
  });

  it('rejects non-allowlisted artwork proxy URLs', async () => {
    const app = createApp();
    const res = await request(app).get('/api/artwork/proxy?url=http://127.0.0.1:8787/api/health');
    expect(res.status).toBe(400);
  });
});
