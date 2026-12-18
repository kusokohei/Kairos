import { config } from '../config.js';
import { getCachedJson, setCachedJson } from '../db/database.js';
import type { ArtworkCandidate } from '../types/domain.js';
import { rateLimitedFetch } from './rateLimiter.js';

const TMDB_API_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/original';

interface TmdbSearchResp {
  results?: Array<{
    id: number;
    name?: string;
    original_name?: string;
    first_air_date?: string;
    genre_ids?: number[];
    backdrop_path?: string | null;
    poster_path?: string | null;
  }>;
}

interface TmdbImagesResp {
  backdrops?: Array<{ file_path: string; width: number; height: number; iso_639_1?: string | null }>;
  posters?: Array<{ file_path: string; width: number; height: number; iso_639_1?: string | null }>;
}

export async function findTmdbAnimeArtwork(
  title: string,
  year?: number | null,
): Promise<{ tmdbId?: number; candidates: ArtworkCandidate[] }> {
  if (!config.tmdb.apiKey) {
    return { candidates: [] };
  }

  const cacheKey = `tmdb:art:${title.toLowerCase()}:${year ?? ''}`;
  const cached = getCachedJson<{ tmdbId?: number; candidates: ArtworkCandidate[] }>(cacheKey);
  if (cached) return cached;

  try {
    const searchUrl = new URL(`${TMDB_API_BASE}/search/tv`);
    searchUrl.searchParams.set('api_key', config.tmdb.apiKey);
    searchUrl.searchParams.set('query', title);
    if (year) searchUrl.searchParams.set('first_air_date_year', String(year));

    const res = await rateLimitedFetch('tmdb', searchUrl.toString());
    if (!res.ok) return { candidates: [] };
    const data = (await res.json()) as TmdbSearchResp;
    const match =
      data.results?.find((r) => r.genre_ids?.includes(16)) ?? data.results?.[0];
    if (!match) return { candidates: [] };

    const imgUrl = new URL(`${TMDB_API_BASE}/tv/${match.id}/images`);
    imgUrl.searchParams.set('api_key', config.tmdb.apiKey);
    const imgRes = await rateLimitedFetch('tmdb', imgUrl.toString());
    const candidates: ArtworkCandidate[] = [];

    if (imgRes.ok) {
      const imgs = (await imgRes.json()) as TmdbImagesResp;
      for (const b of (imgs.backdrops ?? []).slice(0, 4)) {
        candidates.push({
          provider: 'tmdb',
          kind: 'banner',
          url: `${TMDB_IMG_BASE}${b.file_path}`,
          width: b.width,
          height: b.height,
        });
      }
      for (const p of (imgs.posters ?? []).slice(0, 3)) {
        candidates.push({
          provider: 'tmdb',
          kind: 'poster',
          url: `${TMDB_IMG_BASE}${p.file_path}`,
          width: p.width,
          height: p.height,
        });
      }
    } else {
      if (match.poster_path) {
        candidates.push({ provider: 'tmdb', kind: 'poster', url: `${TMDB_IMG_BASE}${match.poster_path}` });
      }
      if (match.backdrop_path) {
        candidates.push({ provider: 'tmdb', kind: 'banner', url: `${TMDB_IMG_BASE}${match.backdrop_path}` });
      }
    }

    const result = { tmdbId: match.id, candidates };
    setCachedJson(cacheKey, 'tmdb', result, 24 * 60 * 60 * 1000);
    return result;
  } catch {
    return { candidates: [] };
  }
}
