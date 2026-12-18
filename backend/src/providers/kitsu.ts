import { config } from '../config.js';
import { getCachedJson, setCachedJson } from '../db/database.js';
import type {
  AnimeRelation,
  ArtworkCandidate,
  CanonicalAnime,
  EpisodeSummary,
  ProviderAnimeListEntry,
  UnifiedWatchStatus,
} from '../types/domain.js';
import { rateLimitedFetch } from './rateLimiter.js';
import {
  fromKitsuStatus,
  inferAtmosphereKeyFromHex,
  stripHtmlTags,
  toKitsuStatus,
} from './statusMap.js';

const KITSU_BASE_URL = 'https://kitsu.io/api/edge';
const KITSU_OAUTH_URL = 'https://kitsu.io/api/oauth/token';

interface KitsuResource {
  id: string;
  type: string;
  attributes: Record<string, unknown>;
  relationships?: Record<string, { data?: { id: string; type: string } | Array<{ id: string; type: string }> | null }>;
}

interface KitsuListResponse {
  data: KitsuResource | KitsuResource[];
  included?: KitsuResource[];
}

function getBestImage(obj: Record<string, unknown> | undefined | null): string | null {
  if (!obj) return null;
  for (const key of ['original', 'large', 'medium', 'small', 'tiny']) {
    const val = obj[key];
    if (typeof val === 'string' && val.startsWith('http')) return val;
  }
  return null;
}

export async function kitsuRequest<T>(
  pathWithQuery: string,
  init: RequestInit = {},
  accessToken?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.api+json',
    'Content-Type': 'application/vnd.api+json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const url = pathWithQuery.startsWith('http') ? pathWithQuery : `${KITSU_BASE_URL}${pathWithQuery}`;
  const res = await rateLimitedFetch('kitsu', url, { ...init, headers });
  if (res.status === 204) {
    return {} as T;
  }
  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const errBody = json as { errors?: Array<{ detail?: string; title?: string }>; error?: string };
    const msg =
      errBody.errors?.map((e) => e.detail || e.title).filter(Boolean).join('; ') ||
      errBody.error ||
      `Kitsu HTTP ${res.status}`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return json as T;
}

export function normalizeKitsuAnime(
  item: KitsuResource,
  included: KitsuResource[] = [],
): CanonicalAnime {
  const attrs = item.attributes;
  const titles = (attrs.titles as Record<string, string | undefined>) || {};
  const english =
    titles.en ||
    titles.en_us ||
    (attrs.canonicalTitle as string) ||
    titles.en_jp ||
    `Kitsu #${item.id}`;
  const romaji = titles.en_jp || (attrs.canonicalTitle as string) || english;
  const nativeTitle = titles.ja_jp || romaji;

  const includedMap = new Map<string, KitsuResource>();
  for (const inc of included) {
    includedMap.set(`${inc.type}:${inc.id}`, inc);
  }

  const genres: string[] = [];
  const categories: string[] = [];
  const studios: string[] = [];
  let anilistId: number | undefined;
  let malId: number | undefined;

  const genreRefs = item.relationships?.genres?.data;
  if (Array.isArray(genreRefs)) {
    for (const ref of genreRefs) {
      const g = includedMap.get(`${ref.type}:${ref.id}`);
      const name = g?.attributes?.name;
      if (typeof name === 'string') genres.push(name);
    }
  }

  const catRefs = item.relationships?.categories?.data;
  if (Array.isArray(catRefs)) {
    for (const ref of catRefs) {
      const c = includedMap.get(`${ref.type}:${ref.id}`);
      const title = c?.attributes?.title;
      if (typeof title === 'string') categories.push(title);
    }
  }

  const mappingRefs = item.relationships?.mappings?.data;
  if (Array.isArray(mappingRefs)) {
    for (const ref of mappingRefs) {
      const m = includedMap.get(`${ref.type}:${ref.id}`);
      const site = m?.attributes?.externalSite;
      const extId = Number(m?.attributes?.externalId);
      if (!Number.isNaN(extId)) {
        if (site === 'anilist/anime') anilistId = extId;
        if (site === 'myanimelist/anime') malId = extId;
      }
    }
  }

  const prodRefs = item.relationships?.animeProductions?.data;
  if (Array.isArray(prodRefs)) {
    for (const ref of prodRefs) {
      const p = includedMap.get(`${ref.type}:${ref.id}`);
      const role = p?.attributes?.role;
      const producerRef = p?.relationships?.producer?.data;
      if (producerRef && !Array.isArray(producerRef) && (role === 'studio' || studios.length === 0)) {
        const prod = includedMap.get(`${producerRef.type}:${producerRef.id}`);
        const name = prod?.attributes?.name;
        if (typeof name === 'string' && !studios.includes(name)) studios.push(name);
      }
    }
  }

  const posterObj = attrs.posterImage as Record<string, unknown> | undefined;
  const coverObj = attrs.coverImage as Record<string, unknown> | undefined;
  const poster = getBestImage(posterObj) || '/art/azure.jpg';
  const banner = getBestImage(coverObj);

  const alternativeArtworks: ArtworkCandidate[] = [];
  if (posterObj) {
    for (const key of ['original', 'large']) {
      const u = posterObj[key];
      if (typeof u === 'string' && u.startsWith('http')) {
        alternativeArtworks.push({ provider: 'kitsu', kind: key === 'original' ? 'poster' : 'cover', url: u });
      }
    }
  }
  if (banner) {
    alternativeArtworks.push({ provider: 'kitsu', kind: 'banner', url: banner });
  }

  const avgRating = Number(attrs.averageRating ?? 0);
  const score = avgRating > 0 ? Number((avgRating / 10).toFixed(1)) : 0;
  const totalEpisodes = Number(attrs.episodeCount || 12);
  const durationMins = Number(attrs.episodeLength || 24);
  const startDate = (attrs.startDate as string | null) ?? null;
  const seasonYear = startDate ? Number(startDate.slice(0, 4)) || null : null;

  const episodes: EpisodeSummary[] = [];
  const epRefs = item.relationships?.episodes?.data;
  if (Array.isArray(epRefs)) {
    for (const ref of epRefs) {
      const ep = includedMap.get(`${ref.type}:${ref.id}`);
      if (!ep) continue;
      const num = Number(ep.attributes.number || episodes.length + 1);
      episodes.push({
        number: num,
        title: (ep.attributes.canonicalTitle as string) || `Episode ${num}`,
        duration: `${Number(ep.attributes.length || durationMins)}m`,
        aired: (ep.attributes.airdate as string) || '',
        synopsis: stripHtmlTags(ep.attributes.synopsis as string) || `${english} — Episode ${num}`,
        thumbnail: getBestImage(ep.attributes.thumbnail as Record<string, unknown>),
      });
    }
    episodes.sort((a, b) => a.number - b.number);
  }

  const relations: AnimeRelation[] = [];
  const relRefs = item.relationships?.mediaRelationships?.data;
  if (Array.isArray(relRefs)) {
    for (const ref of relRefs) {
      const r = includedMap.get(`${ref.type}:${ref.id}`);
      if (!r) continue;
      const destRef = r.relationships?.destination?.data;
      if (!destRef || Array.isArray(destRef) || destRef.type !== 'anime') continue;
      const dest = includedMap.get(`${destRef.type}:${destRef.id}`);
      const dTitle =
        ((dest?.attributes?.titles as Record<string, string>)?.en ||
          (dest?.attributes?.canonicalTitle as string) ||
          `Kitsu #${destRef.id}`);
      relations.push({
        id: `kt-${destRef.id}`,
        kitsuId: Number(destRef.id),
        relationType: String(r.attributes.role || 'RELATED').toUpperCase(),
        title: dTitle,
        poster: getBestImage(dest?.attributes?.posterImage as Record<string, unknown>) ?? undefined,
      });
    }
  }

  const kitsuIdNum = Number(item.id);
  const popRank = Number(attrs.popularityRank || 9999);
  const ratedRank = Number(attrs.ratingRank || 9999);
  const userCount = Number(attrs.userCount || 0);

  return {
    id: anilistId ? `al-${anilistId}` : `kt-${item.id}`,
    externalIds: {
      anilist: anilistId,
      mal: malId,
      kitsu: Number.isNaN(kitsuIdNum) ? undefined : kitsuIdNum,
    },
    title: english,
    romajiTitle: romaji,
    nativeTitle,
    studio: (studios[0] || 'KITSU STUDIO').toUpperCase(),
    studios,
    artwork: poster,
    largeCover: poster,
    bannerImage: banner,
    artworkProvider: 'kitsu',
    alternativeArtworks,
    atmosphereKey: inferAtmosphereKeyFromHex(null, genres.length ? genres : categories),
    score,
    popularity: userCount,
    popularityRank: popRank,
    ratedRank,
    seasonalRank: popRank,
    popularityLabel: `${userCount.toLocaleString()} users`,
    season: seasonYear ? String(seasonYear) : 'TBA',
    seasonYear,
    format: String(attrs.subtype || 'TV').toUpperCase(),
    airingStatus: attrs.status === 'current' ? 'Airing' : attrs.status === 'upcoming' ? 'Upcoming' : 'Finished',
    duration: `${durationMins}m`,
    source: 'Anime',
    totalEpisodes,
    genres: genres.length ? genres : categories.slice(0, 5),
    categories,
    synopsis: stripHtmlTags(attrs.synopsis as string) || 'No synopsis available.',
    episodes,
    cast: [],
    relations,
  };
}

export async function searchKitsuAnime(query: string, limit = 15): Promise<CanonicalAnime[]> {
  const cacheKey = `kitsu:search:${query}:${limit}`;
  const cached = getCachedJson<CanonicalAnime[]>(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({
    'page[limit]': String(limit),
    include: 'genres,categories,mappings',
  });
  if (query.trim()) {
    params.set('filter[text]', query.trim());
  } else {
    params.set('sort', '-userCount');
  }
  const resp = await kitsuRequest<KitsuListResponse>(`/anime?${params.toString()}`);
  const items = Array.isArray(resp.data) ? resp.data : [resp.data];
  const result = items.map((item) => normalizeKitsuAnime(item, resp.included ?? []));
  setCachedJson(cacheKey, 'kitsu', result, 10 * 60 * 1000);
  return result;
}

export async function getKitsuAnimeDetails(kitsuId: number): Promise<CanonicalAnime> {
  const cacheKey = `kitsu:detail:${kitsuId}`;
  const cached = getCachedJson<CanonicalAnime>(cacheKey);
  if (cached) return cached;

  const resp = await kitsuRequest<KitsuListResponse>(
    `/anime/${kitsuId}?include=genres,categories,mappings,episodes,animeProductions.producer,mediaRelationships.destination`,
  );
  const item = Array.isArray(resp.data) ? resp.data[0] : resp.data;
  const result = normalizeKitsuAnime(item, resp.included ?? []);
  setCachedJson(cacheKey, 'kitsu', result, 15 * 60 * 1000);
  return result;
}

export async function findKitsuMappingsByExternal(
  externalSite: 'anilist/anime' | 'myanimelist/anime',
  externalId: number,
): Promise<{ kitsuId?: number; anilistId?: number; malId?: number; artwork: ArtworkCandidate[] }> {
  const cacheKey = `kitsu:map:${externalSite}:${externalId}`;
  const cached = getCachedJson<{ kitsuId?: number; anilistId?: number; malId?: number; artwork: ArtworkCandidate[] }>(
    cacheKey,
  );
  if (cached) return cached;

  try {
    const resp = await kitsuRequest<KitsuListResponse>(
      `/mappings?filter[externalSite]=${encodeURIComponent(externalSite)}&filter[externalId]=${externalId}&include=item`,
    );
    const mappings = Array.isArray(resp.data) ? resp.data : [resp.data];
    const first = mappings[0];
    if (!first) return { artwork: [] };

    const itemRef = first.relationships?.item?.data;
    const kitsuId = !Array.isArray(itemRef) && itemRef?.id ? Number(itemRef.id) : undefined;
    const animeRes = (resp.included ?? []).find((inc) => inc.type === 'anime' && String(inc.id) === String(kitsuId));

    const artwork: ArtworkCandidate[] = [];
    if (animeRes) {
      const poster = getBestImage(animeRes.attributes.posterImage as Record<string, unknown>);
      const cover = getBestImage(animeRes.attributes.coverImage as Record<string, unknown>);
      if (poster) artwork.push({ provider: 'kitsu', kind: 'poster', url: poster });
      if (cover) artwork.push({ provider: 'kitsu', kind: 'banner', url: cover });
    }

    const out = {
      kitsuId,
      anilistId: externalSite === 'anilist/anime' ? externalId : undefined,
      malId: externalSite === 'myanimelist/anime' ? externalId : undefined,
      artwork,
    };
    setCachedJson(cacheKey, 'kitsu', out, 24 * 60 * 60 * 1000);
    return out;
  } catch {
    return { artwork: [] };
  }
}

export async function loginKitsuWithPassword(
  username: string,
  password: string,
): Promise<{
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number;
  userId: string;
  username: string;
}> {
  const body = new URLSearchParams({
    grant_type: 'password',
    username,
    password,
  });
  if (config.kitsu.clientId) body.set('client_id', config.kitsu.clientId);
  if (config.kitsu.clientSecret) body.set('client_secret', config.kitsu.clientSecret);

  const res = await rateLimitedFetch('kitsu', KITSU_OAUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: body.toString(),
  });
  const json = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || json.error || `Kitsu auth failed (${res.status})`);
  }

  const userResp = await kitsuRequest<KitsuListResponse>('/users?filter[self]=true', {}, json.access_token);
  const userObj = Array.isArray(userResp.data) ? userResp.data[0] : userResp.data;
  if (!userObj) throw new Error('Unable to resolve Kitsu user profile');

  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? null,
    expiresIn: json.expires_in ?? 2592000,
    userId: userObj.id,
    username: String(userObj.attributes.name || userObj.attributes.slug || username),
  };
}

export async function refreshKitsuToken(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number;
}> {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
  if (config.kitsu.clientId) body.set('client_id', config.kitsu.clientId);
  if (config.kitsu.clientSecret) body.set('client_secret', config.kitsu.clientSecret);

  const res = await rateLimitedFetch('kitsu', KITSU_OAUTH_URL, {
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
    throw new Error(json.error || `Kitsu refresh failed (${res.status})`);
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? refreshToken,
    expiresIn: json.expires_in ?? 2592000,
  };
}

export async function fetchKitsuUserLibrary(
  accessToken: string,
  kitsuUserId: string,
): Promise<ProviderAnimeListEntry[]> {
  const entries: ProviderAnimeListEntry[] = [];
  let nextPath: string | null =
    `/library-entries?filter[user_id]=${encodeURIComponent(kitsuUserId)}&filter[kind]=anime&include=anime,anime.mappings&page[limit]=50`;

  while (nextPath && entries.length < 500) {
    const resp: KitsuListResponse & { links?: { next?: string } } = await kitsuRequest(
      nextPath,
      {},
      accessToken,
    );
    const includedMap = new Map<string, KitsuResource>();
    for (const inc of resp.included ?? []) {
      includedMap.set(`${inc.type}:${inc.id}`, inc);
    }

    const dataArr = Array.isArray(resp.data) ? resp.data : [resp.data];
    for (const le of dataArr) {
      const animeRef = le.relationships?.anime?.data;
      if (!animeRef || Array.isArray(animeRef)) continue;
      const animeRes = includedMap.get(`anime:${animeRef.id}`);
      if (!animeRes) continue;

      let anilistId: number | undefined;
      let malId: number | undefined;
      const mapRefs = animeRes.relationships?.mappings?.data;
      if (Array.isArray(mapRefs)) {
        for (const mr of mapRefs) {
          const m = includedMap.get(`${mr.type}:${mr.id}`);
          const site = m?.attributes?.externalSite;
          const ext = Number(m?.attributes?.externalId);
          if (!Number.isNaN(ext)) {
            if (site === 'anilist/anime') anilistId = ext;
            if (site === 'myanimelist/anime') malId = ext;
          }
        }
      }

      const ratingTwenty = le.attributes.ratingTwenty as number | null | undefined;
      const titles = (animeRes.attributes.titles as Record<string, string | undefined>) || {};
      const title =
        titles.en || titles.en_us || (animeRes.attributes.canonicalTitle as string) || `Kitsu #${animeRes.id}`;

      entries.push({
        provider: 'kitsu',
        externalMediaId: animeRes.id,
        externalEntryId: le.id,
        kitsuId: Number(animeRes.id),
        anilistId,
        malId,
        title,
        romajiTitle: titles.en_jp || undefined,
        status: fromKitsuStatus(le.attributes.status as string),
        watchedEpisodes: Number(le.attributes.progress ?? 0),
        totalEpisodes: Number(animeRes.attributes.episodeCount || 12),
        personalRating: ratingTwenty ? Number((ratingTwenty / 2).toFixed(1)) : null,
        startDate: (le.attributes.startedAt as string | null)?.slice(0, 10) ?? null,
        finishDate: (le.attributes.finishedAt as string | null)?.slice(0, 10) ?? null,
        notes: (le.attributes.notes as string) ?? '',
        updatedAt: (le.attributes.updatedAt as string | null) ?? null,
        posterUrl: getBestImage(animeRes.attributes.posterImage as Record<string, unknown>),
      });
    }

    nextPath = resp.links?.next ?? null;
  }

  return entries;
}

export async function saveKitsuLibraryEntry(
  accessToken: string,
  payload: {
    kitsuUserId: string;
    kitsuAnimeId: number;
    existingEntryId?: string | null;
    status: UnifiedWatchStatus;
    progress: number;
    rating?: number | null;
    notes?: string;
  },
): Promise<{ entryId: string }> {
  const attributes: Record<string, unknown> = {
    status: toKitsuStatus(payload.status),
    progress: payload.progress,
  };
  if (payload.rating !== undefined && payload.rating !== null) {
    attributes.ratingTwenty = Math.max(2, Math.min(20, Math.round(payload.rating * 2)));
  }
  if (payload.notes !== undefined) {
    attributes.notes = payload.notes;
  }

  if (payload.existingEntryId) {
    const resp = await kitsuRequest<KitsuListResponse>(
      `/library-entries/${payload.existingEntryId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          data: {
            id: payload.existingEntryId,
            type: 'libraryEntries',
            attributes,
          },
        }),
      },
      accessToken,
    );
    const resObj = Array.isArray(resp.data) ? resp.data[0] : resp.data;
    return { entryId: resObj.id };
  }

  const resp = await kitsuRequest<KitsuListResponse>(
    '/library-entries',
    {
      method: 'POST',
      body: JSON.stringify({
        data: {
          type: 'libraryEntries',
          attributes,
          relationships: {
            anime: { data: { type: 'anime', id: String(payload.kitsuAnimeId) } },
            user: { data: { type: 'users', id: String(payload.kitsuUserId) } },
          },
        },
      }),
    },
    accessToken,
  );
  const resObj = Array.isArray(resp.data) ? resp.data[0] : resp.data;
  return { entryId: resObj.id };
}
