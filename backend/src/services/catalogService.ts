import { getDb } from '../db/database.js';
import {
  getAniListAnimeByMalId,
  getAniListAnimeDetails,
  getAniListGenres,
  getAniListPopular,
  getAniListSeasonal,
  getAniListTrending,
  searchAniListAnime,
} from '../providers/anilist.js';
import { deduplicateAnimeList, findLocalAnimeByExternalIds } from '../providers/idMapper.js';
import { getKitsuAnimeDetails, searchKitsuAnime } from '../providers/kitsu.js';
import { getMalAnimeDetails, searchMalAnime } from '../providers/mal.js';
import type { CanonicalAnime } from '../types/domain.js';
import { resolveAnimeArtwork } from './artworkResolver.js';

export function saveCanonicalAnime(anime: CanonicalAnime): void {
  const db = getDb();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO anime_catalog (
      id, anilist_id, mal_id, kitsu_id, tmdb_id,
      title_english, title_romaji, title_native, synopsis,
      studio, studios_json, format, airing_status, season, season_year,
      episodes_total, duration_mins, source, score, popularity,
      popularity_rank, rated_rank, seasonal_rank, next_airing_ep, next_airing_at,
      atmosphere_key, dominant_color, genres_json, categories_json,
      episodes_json, cast_json, relations_json, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      anilist_id = COALESCE(excluded.anilist_id, anime_catalog.anilist_id),
      mal_id = COALESCE(excluded.mal_id, anime_catalog.mal_id),
      kitsu_id = COALESCE(excluded.kitsu_id, anime_catalog.kitsu_id),
      tmdb_id = COALESCE(excluded.tmdb_id, anime_catalog.tmdb_id),
      title_english = excluded.title_english,
      title_romaji = excluded.title_romaji,
      title_native = excluded.title_native,
      synopsis = excluded.synopsis,
      studio = excluded.studio,
      studios_json = excluded.studios_json,
      format = excluded.format,
      airing_status = excluded.airing_status,
      season = excluded.season,
      season_year = excluded.season_year,
      episodes_total = excluded.episodes_total,
      duration_mins = excluded.duration_mins,
      source = excluded.source,
      score = excluded.score,
      popularity = excluded.popularity,
      popularity_rank = excluded.popularity_rank,
      rated_rank = excluded.rated_rank,
      seasonal_rank = excluded.seasonal_rank,
      next_airing_ep = excluded.next_airing_ep,
      next_airing_at = excluded.next_airing_at,
      atmosphere_key = excluded.atmosphere_key,
      dominant_color = COALESCE(excluded.dominant_color, anime_catalog.dominant_color),
      genres_json = excluded.genres_json,
      categories_json = excluded.categories_json,
      episodes_json = CASE WHEN json_array_length(excluded.episodes_json) > 0 THEN excluded.episodes_json ELSE anime_catalog.episodes_json END,
      cast_json = CASE WHEN json_array_length(excluded.cast_json) > 0 THEN excluded.cast_json ELSE anime_catalog.cast_json END,
      relations_json = CASE WHEN json_array_length(excluded.relations_json) > 0 THEN excluded.relations_json ELSE anime_catalog.relations_json END,
      updated_at = excluded.updated_at`,
  ).run(
    anime.id,
    anime.externalIds.anilist ?? null,
    anime.externalIds.mal ?? null,
    anime.externalIds.kitsu ?? null,
    anime.externalIds.tmdb ?? null,
    anime.title,
    anime.romajiTitle,
    anime.nativeTitle,
    anime.synopsis,
    anime.studio,
    JSON.stringify(anime.studios),
    anime.format,
    anime.airingStatus,
    anime.season,
    anime.seasonYear ?? null,
    anime.totalEpisodes,
    parseInt(anime.duration, 10) || 24,
    anime.source,
    anime.score,
    anime.popularity,
    anime.popularityRank,
    anime.ratedRank,
    anime.seasonalRank,
    null,
    anime.nextAiringAt ?? null,
    anime.atmosphereKey,
    anime.dominantColor ?? null,
    JSON.stringify(anime.genres),
    JSON.stringify(anime.categories ?? []),
    JSON.stringify(anime.episodes),
    JSON.stringify(anime.cast),
    JSON.stringify(anime.relations),
    now,
  );

  // Save initial artwork candidates
  const upsertArt = db.prepare(
    `INSERT INTO artwork_assets (anime_id, provider, kind, url, is_valid, priority_score, dominant_color, checked_at)
     VALUES (?, ?, ?, ?, 1, ?, ?, ?)
     ON CONFLICT(anime_id, url) DO NOTHING`,
  );
  for (const alt of anime.alternativeArtworks) {
    if (!alt.url.startsWith('http')) continue;
    upsertArt.run(
      anime.id,
      alt.provider,
      alt.kind,
      alt.url,
      alt.kind === 'banner' ? 50 : 40,
      alt.dominantColor ?? null,
      now,
    );
  }
}

export function loadLocalAnimeById(id: string): CanonicalAnime | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM anime_catalog WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;

  const artRows = db
    .prepare(
      `SELECT provider, kind, url, width, height, is_valid, priority_score, dominant_color
       FROM artwork_assets WHERE anime_id = ? AND is_valid = 1 ORDER BY priority_score DESC`,
    )
    .all(id) as Array<{
    provider: 'anilist' | 'mal' | 'kitsu' | 'tmdb';
    kind: 'poster' | 'cover' | 'banner' | 'alternative';
    url: string;
    width: number | null;
    height: number | null;
    is_valid: number;
    priority_score: number;
    dominant_color: string | null;
  }>;

  const poster =
    artRows.find((a) => a.kind === 'poster')?.url ??
    artRows.find((a) => a.kind === 'cover')?.url ??
    artRows[0]?.url ??
    '/art/azure.jpg';
  const banner = artRows.find((a) => a.kind === 'banner')?.url ?? null;
  const pop = Number(row.popularity ?? 0);

  return {
    id: String(row.id),
    externalIds: {
      anilist: row.anilist_id ? Number(row.anilist_id) : undefined,
      mal: row.mal_id ? Number(row.mal_id) : undefined,
      kitsu: row.kitsu_id ? Number(row.kitsu_id) : undefined,
      tmdb: row.tmdb_id ? Number(row.tmdb_id) : undefined,
    },
    title: String(row.title_english),
    romajiTitle: String(row.title_romaji),
    nativeTitle: String(row.title_native || ''),
    studio: String(row.studio || 'STUDIO'),
    studios: JSON.parse(String(row.studios_json || '[]')),
    artwork: poster,
    largeCover: poster,
    bannerImage: banner,
    artworkProvider: artRows[0]?.provider ?? 'anilist',
    alternativeArtworks: artRows.map((a) => ({
      provider: a.provider,
      kind: a.kind,
      url: a.url,
      width: a.width,
      height: a.height,
      isValid: a.is_valid === 1,
      priorityScore: a.priority_score,
      dominantColor: a.dominant_color,
    })),
    atmosphereKey: (row.atmosphere_key as CanonicalAnime['atmosphereKey']) || 'azure',
    dominantColor: (row.dominant_color as string | null) ?? null,
    score: Number(row.score ?? 0),
    popularity: pop,
    popularityRank: Number(row.popularity_rank ?? 9999),
    ratedRank: Number(row.rated_rank ?? 9999),
    seasonalRank: Number(row.seasonal_rank ?? 9999),
    popularityLabel: `${pop.toLocaleString()} popularity`,
    season: String(row.season || 'TBA'),
    seasonYear: row.season_year ? Number(row.season_year) : null,
    format: String(row.format || 'TV'),
    airingStatus: String(row.airing_status || 'Finished'),
    duration: `${Number(row.duration_mins || 24)}m`,
    source: String(row.source || 'Original'),
    totalEpisodes: Number(row.episodes_total || 12),
    genres: JSON.parse(String(row.genres_json || '[]')),
    categories: JSON.parse(String(row.categories_json || '[]')),
    synopsis: String(row.synopsis || ''),
    nextAiringAt: row.next_airing_at ? Number(row.next_airing_at) : null,
    episodes: JSON.parse(String(row.episodes_json || '[]')),
    cast: JSON.parse(String(row.cast_json || '[]')),
    relations: JSON.parse(String(row.relations_json || '[]')),
  };
}

export async function getHomeDiscoveryFeed(): Promise<{
  trending: CanonicalAnime[];
  popular: CanonicalAnime[];
  seasonal: CanonicalAnime[];
  recommendations: CanonicalAnime[];
  genres: string[];
}> {
  const [trending, popular, seasonal, genres] = await Promise.all([
    getAniListTrending(1, 12),
    getAniListPopular(1, 12),
    getAniListSeasonal(undefined, undefined, 1, 12),
    getAniListGenres(),
  ]);

  const all = deduplicateAnimeList([...trending, ...popular, ...seasonal]);
  for (const item of all) {
    saveCanonicalAnime(item);
  }

  // Recommendations: top highest-rated items not in top 3 trending
  const trendingIds = new Set(trending.slice(0, 3).map((t) => t.id));
  const recommendations = [...popular, ...seasonal]
    .filter((a) => !trendingIds.has(a.id))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  return {
    trending,
    popular,
    seasonal,
    recommendations: deduplicateAnimeList(recommendations),
    genres,
  };
}

export async function unifiedSearchAnime(opts: {
  query?: string;
  genre?: string;
  season?: string;
  year?: number;
  format?: string;
  sort?: string;
  page?: number;
  perPage?: number;
}): Promise<CanonicalAnime[]> {
  const tasks: Array<Promise<CanonicalAnime[]>> = [searchAniListAnime(opts)];

  // Enrich text queries with Kitsu & MAL (when MAL_CLIENT_ID is configured)
  if (opts.query?.trim() && !opts.genre && !opts.season && !opts.format) {
    tasks.push(searchKitsuAnime(opts.query, 8).catch(() => []));
    tasks.push(searchMalAnime(opts.query, 8).catch(() => []));
  }

  const settled = await Promise.all(tasks);
  const merged = deduplicateAnimeList(settled.flat());
  for (const item of merged) {
    saveCanonicalAnime(item);
  }
  return merged;
}

export async function getCanonicalAnimeDetails(
  idOrExternal: string,
  opts: { enrichArtwork?: boolean } = { enrichArtwork: true },
): Promise<CanonicalAnime | null> {
  let anime: CanonicalAnime | null = null;

  if (idOrExternal.startsWith('al-')) {
    const alId = Number(idOrExternal.slice(3));
    if (!Number.isNaN(alId)) {
      anime = await getAniListAnimeDetails(alId);
    }
  } else if (idOrExternal.startsWith('mal-')) {
    const malId = Number(idOrExternal.slice(4));
    if (!Number.isNaN(malId)) {
      anime = (await getAniListAnimeByMalId(malId)) ?? (await getMalAnimeDetails(malId));
    }
  } else if (idOrExternal.startsWith('kt-')) {
    const ktId = Number(idOrExternal.slice(3));
    if (!Number.isNaN(ktId)) {
      const kt = await getKitsuAnimeDetails(ktId);
      if (kt.externalIds.anilist) {
        anime = await getAniListAnimeDetails(kt.externalIds.anilist).catch(() => kt);
      } else {
        anime = kt;
      }
    }
  } else if (/^\d+$/.test(idOrExternal)) {
    const alId = Number(idOrExternal);
    anime = await getAniListAnimeDetails(alId);
  } else {
    anime = loadLocalAnimeById(idOrExternal);
  }

  if (!anime) {
    const localId = loadLocalAnimeById(idOrExternal);
    if (localId) return localId;
    return null;
  }

  // Merge existing local ID if already saved under canonical ID
  const existingId = findLocalAnimeByExternalIds(anime.externalIds);
  if (existingId && existingId !== anime.id) {
    anime.id = existingId;
  }

  saveCanonicalAnime(anime);

  if (opts.enrichArtwork) {
    const resolved = await resolveAnimeArtwork(anime, { probeDimensions: true });
    anime.artwork = resolved.poster;
    anime.largeCover = resolved.largeCover;
    anime.bannerImage = resolved.banner;
    anime.artworkProvider = resolved.provider;
    anime.alternativeArtworks = resolved.alternatives;
  }

  return anime;
}
