import { config } from '../config.js';
import { getCachedJson, setCachedJson } from '../db/database.js';
import type {
  AnimeRelation,
  ArtworkCandidate,
  CanonicalAnime,
  ProviderAnimeListEntry,
  UnifiedWatchStatus,
} from '../types/domain.js';
import { rateLimitedFetch } from './rateLimiter.js';
import {
  fromMalStatus,
  getCurrentAnimeSeason,
  inferAtmosphereKeyFromHex,
  toMalStatus,
} from './statusMap.js';

const MAL_API_BASE = 'https://api.myanimelist.net/v2';
const MAL_AUTH_URL = 'https://myanimelist.net/v1/oauth2/authorize';
const MAL_TOKEN_URL = 'https://myanimelist.net/v1/oauth2/token';

const MAL_ANIME_FIELDS = [
  'id',
  'title',
  'main_picture',
  'alternative_titles',
  'start_date',
  'synopsis',
  'mean',
  'rank',
  'popularity',
  'num_list_users',
  'media_type',
  'status',
  'genres',
  'num_episodes',
  'start_season',
  'source',
  'average_episode_duration',
  'studios',
  'pictures',
  'related_anime',
].join(',');

interface MalNode {
  id: number;
  title: string;
  main_picture?: { medium?: string; large?: string };
  alternative_titles?: { synonyms?: string[]; en?: string; ja?: string };
  start_date?: string;
  synopsis?: string;
  mean?: number;
  rank?: number;
  popularity?: number;
  num_list_users?: number;
  media_type?: string;
  status?: string;
  genres?: Array<{ id: number; name: string }>;
  num_episodes?: number;
  start_season?: { year?: number; season?: string };
  source?: string;
  average_episode_duration?: number;
  studios?: Array<{ id: number; name: string }>;
  pictures?: Array<{ medium?: string; large?: string }>;
  related_anime?: Array<{
    node: { id: number; title: string; main_picture?: { medium?: string; large?: string } };
    relation_type: string;
    relation_type_formatted: string;
  }>;
}

export function isMalPublicConfigured(): boolean {
  return Boolean(config.mal.clientId);
}

async function malRequest<T>(
  pathOrUrl: string,
  init: RequestInit = {},
  accessToken?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else if (config.mal.clientId) {
    headers['X-MAL-CLIENT-ID'] = config.mal.clientId;
  } else {
    throw new Error('MAL_CLIENT_ID is not configured');
  }

  const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${MAL_API_BASE}${pathOrUrl}`;
  const res = await rateLimitedFetch('mal', url, { ...init, headers });
  if (res.status === 204) return {} as T;
  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const errBody = json as { message?: string; error?: string };
    const err = new Error(errBody.message || errBody.error || `MAL HTTP ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return json as T;
}

export function normalizeMalAnime(node: MalNode): CanonicalAnime {
  const english = node.alternative_titles?.en?.trim() || node.title;
  const romaji = node.title;
  const nativeTitle = node.alternative_titles?.ja?.trim() || romaji;
  const studios = (node.studios ?? []).map((s) => s.name);
  const genres = (node.genres ?? []).map((g) => g.name);
  const poster = node.main_picture?.large || node.main_picture?.medium || '/art/azure.jpg';

  const alternativeArtworks: ArtworkCandidate[] = [];
  if (node.main_picture?.large) {
    alternativeArtworks.push({ provider: 'mal', kind: 'poster', url: node.main_picture.large });
  }
  for (const pic of node.pictures ?? []) {
    const u = pic.large || pic.medium;
    if (u && u !== node.main_picture?.large) {
      alternativeArtworks.push({ provider: 'mal', kind: 'alternative', url: u });
    }
  }

  const durationMins = node.average_episode_duration
    ? Math.max(1, Math.round(node.average_episode_duration / 60))
    : 24;
  const totalEpisodes = node.num_episodes && node.num_episodes > 0 ? node.num_episodes : 12;
  const seasonLabel = node.start_season?.season && node.start_season?.year
    ? `${node.start_season.season.toUpperCase()} ${node.start_season.year}`
    : node.start_date?.slice(0, 4) || 'TBA';
  const users = node.num_list_users ?? 0;

  const relations: AnimeRelation[] = (node.related_anime ?? []).slice(0, 8).map((r) => ({
    id: `mal-${r.node.id}`,
    malId: r.node.id,
    relationType: r.relation_type_formatted || r.relation_type.toUpperCase(),
    title: r.node.title,
    poster: r.node.main_picture?.large || r.node.main_picture?.medium,
  }));

  return {
    id: `mal-${node.id}`,
    externalIds: { mal: node.id },
    title: english,
    romajiTitle: romaji,
    nativeTitle,
    studio: (studios[0] || 'MAL STUDIO').toUpperCase(),
    studios,
    artwork: poster,
    largeCover: poster,
    bannerImage: null,
    artworkProvider: 'mal',
    alternativeArtworks,
    atmosphereKey: inferAtmosphereKeyFromHex(null, genres),
    score: Number((node.mean ?? 0).toFixed(1)),
    popularity: users,
    popularityRank: node.popularity ?? 9999,
    ratedRank: node.rank ?? 9999,
    seasonalRank: node.popularity ?? 9999,
    popularityLabel: `${users.toLocaleString()} members`,
    season: seasonLabel,
    seasonYear: node.start_season?.year ?? null,
    format: (node.media_type || 'TV').toUpperCase(),
    airingStatus:
      node.status === 'currently_airing'
        ? 'Airing'
        : node.status === 'not_yet_aired'
          ? 'Upcoming'
          : 'Finished',
    duration: `${durationMins}m`,
    source: (node.source || 'original').replace(/_/g, ' '),
    totalEpisodes,
    genres,
    synopsis: node.synopsis || 'No synopsis available.',
    episodes: Array.from({ length: Math.min(totalEpisodes, 50) }, (_, idx) => ({
      number: idx + 1,
      title: `Episode ${String(idx + 1).padStart(2, '0')}`,
      duration: `${durationMins}m`,
      aired: seasonLabel,
      synopsis: `${english} — Episode ${idx + 1}`,
    })),
    cast: [],
    relations,
  };
}

export async function searchMalAnime(query: string, limit = 15): Promise<CanonicalAnime[]> {
  if (!isMalPublicConfigured() || !query.trim()) return [];
  const cacheKey = `mal:search:${query}:${limit}`;
  const cached = getCachedJson<CanonicalAnime[]>(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({
    q: query.trim(),
    limit: String(limit),
    fields: MAL_ANIME_FIELDS,
  });
  const resp = await malRequest<{ data: Array<{ node: MalNode }> }>(`/anime?${params.toString()}`);
  const result = resp.data.map((d) => normalizeMalAnime(d.node));
  setCachedJson(cacheKey, 'mal', result, 10 * 60 * 1000);
  return result;
}

export async function getMalAnimeDetails(malId: number): Promise<CanonicalAnime | null> {
  if (!isMalPublicConfigured()) return null;
  const cacheKey = `mal:detail:${malId}`;
  const cached = getCachedJson<CanonicalAnime>(cacheKey);
  if (cached) return cached;

  const node = await malRequest<MalNode>(`/anime/${malId}?fields=${encodeURIComponent(MAL_ANIME_FIELDS)}`);
  const result = normalizeMalAnime(node);
  setCachedJson(cacheKey, 'mal', result, 15 * 60 * 1000);
  return result;
}

export async function getMalRankings(
  rankingType: 'all' | 'airing' | 'bypopularity' | 'upcoming' = 'all',
  limit = 16,
): Promise<CanonicalAnime[]> {
  if (!isMalPublicConfigured()) return [];
  const cacheKey = `mal:ranking:${rankingType}:${limit}`;
  const cached = getCachedJson<CanonicalAnime[]>(cacheKey);
  if (cached) return cached;

  const resp = await malRequest<{ data: Array<{ node: MalNode }> }>(
    `/anime/ranking?ranking_type=${rankingType}&limit=${limit}&fields=${encodeURIComponent(MAL_ANIME_FIELDS)}`,
  );
  const result = resp.data.map((d) => normalizeMalAnime(d.node));
  setCachedJson(cacheKey, 'mal', result, 10 * 60 * 1000);
  return result;
}

export async function getMalSeasonal(
  year?: number,
  season?: string,
  limit = 16,
): Promise<CanonicalAnime[]> {
  if (!isMalPublicConfigured()) return [];
  const cur = getCurrentAnimeSeason();
  const y = year || cur.year;
  const s = (season || cur.season).toLowerCase();
  const cacheKey = `mal:seasonal:${y}:${s}:${limit}`;
  const cached = getCachedJson<CanonicalAnime[]>(cacheKey);
  if (cached) return cached;

  const resp = await malRequest<{ data: Array<{ node: MalNode }> }>(
    `/anime/season/${y}/${s}?limit=${limit}&sort=anime_num_list_users&fields=${encodeURIComponent(MAL_ANIME_FIELDS)}`,
  );
  const result = resp.data.map((d) => normalizeMalAnime(d.node));
  setCachedJson(cacheKey, 'mal', result, 10 * 60 * 1000);
  return result;
}

export function buildMalAuthorizeUrl(state: string, codeVerifier: string): string {
  // MyAnimeList OAuth 2.0 PKCE strictly requires code_challenge_method=plain (code_challenge === code_verifier)
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: config.mal.clientId,
    redirect_uri: config.mal.redirectUri,
    code_challenge: codeVerifier,
    code_challenge_method: 'plain',
    state,
  });
  return `${MAL_AUTH_URL}?${params.toString()}`;
}

export async function exchangeMalCode(
  code: string,
  codeVerifier: string,
): Promise<{ accessToken: string; refreshToken: string | null; expiresIn: number }> {
  const body = new URLSearchParams({
    client_id: config.mal.clientId,
    grant_type: 'authorization_code',
    code,
    code_verifier: codeVerifier,
    redirect_uri: config.mal.redirectUri,
  });
  if (config.mal.clientSecret) body.set('client_secret', config.mal.clientSecret);

  const res = await rateLimitedFetch('mal', MAL_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: body.toString(),
  });
  const json = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    message?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(json.message || json.error || `MAL OAuth error (${res.status})`);
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? null,
    expiresIn: json.expires_in ?? 2592000,
  };
}

export async function refreshMalToken(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number;
}> {
  const body = new URLSearchParams({
    client_id: config.mal.clientId,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
  if (config.mal.clientSecret) body.set('client_secret', config.mal.clientSecret);

  const res = await rateLimitedFetch('mal', MAL_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: body.toString(),
  });
  const json = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(json.error || `MAL token refresh failed (${res.status})`);
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? refreshToken,
    expiresIn: json.expires_in ?? 2592000,
  };
}

export async function getMalUserProfile(accessToken: string): Promise<{ id: number; name: string }> {
  return malRequest<{ id: number; name: string }>('/users/@me', {}, accessToken);
}

export async function fetchMalUserAnimeList(accessToken: string): Promise<ProviderAnimeListEntry[]> {
  const entries: ProviderAnimeListEntry[] = [];
  let nextUrl: string | null =
    `${MAL_API_BASE}/users/@me/animelist?fields=list_status,num_episodes,main_picture,alternative_titles&limit=100`;

  while (nextUrl && entries.length < 500) {
    const resp: {
      data: Array<{
        node: MalNode;
        list_status: {
          status: string;
          score: number;
          num_episodes_watched: number;
          updated_at?: string;
          comments?: string;
          start_date?: string;
          finish_date?: string;
        };
      }>;
      paging?: { next?: string };
    } = await malRequest(nextUrl, {}, accessToken);

    for (const row of resp.data) {
      const ls = row.list_status;
      entries.push({
        provider: 'mal',
        externalMediaId: String(row.node.id),
        malId: row.node.id,
        title: row.node.alternative_titles?.en || row.node.title,
        romajiTitle: row.node.title,
        status: fromMalStatus(ls.status),
        watchedEpisodes: ls.num_episodes_watched ?? 0,
        totalEpisodes: row.node.num_episodes || Math.max(ls.num_episodes_watched ?? 0, 12),
        personalRating: ls.score > 0 ? ls.score : null,
        startDate: ls.start_date ?? null,
        finishDate: ls.finish_date ?? null,
        notes: ls.comments ?? '',
        updatedAt: ls.updated_at ?? null,
        posterUrl: row.node.main_picture?.large || row.node.main_picture?.medium || null,
      });
    }

    nextUrl = resp.paging?.next ?? null;
  }
  return entries;
}

export async function updateMalListStatus(
  accessToken: string,
  malId: number,
  payload: {
    status: UnifiedWatchStatus;
    watchedEpisodes: number;
    score?: number | null;
    notes?: string;
    startDate?: string | null;
    finishDate?: string | null;
  },
): Promise<void> {
  const form = new URLSearchParams({
    status: toMalStatus(payload.status),
    num_watched_episodes: String(payload.watchedEpisodes),
  });
  if (payload.score !== undefined && payload.score !== null) {
    form.set('score', String(Math.round(Math.max(0, Math.min(10, payload.score)))));
  }
  if (payload.notes !== undefined) {
    form.set('comments', payload.notes);
  }
  if (payload.startDate && /^\d{4}-\d{2}-\d{2}$/.test(payload.startDate)) {
    form.set('start_date', payload.startDate);
  }
  if (payload.finishDate && /^\d{4}-\d{2}-\d{2}$/.test(payload.finishDate)) {
    form.set('finish_date', payload.finishDate);
  }

  await malRequest(
    `/anime/${malId}/my_list_status`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    },
    accessToken,
  );
}

export async function deleteMalListStatus(accessToken: string, malId: number): Promise<void> {
  await malRequest(`/anime/${malId}/my_list_status`, { method: 'DELETE' }, accessToken);
}
