import { config } from '../config.js';
import { getCachedJson, setCachedJson } from '../db/database.js';
import type {
  AnimeRelation,
  CanonicalAnime,
  CastSummary,
  EpisodeSummary,
  ProviderAnimeListEntry,
  UnifiedWatchStatus,
} from '../types/domain.js';
import { rateLimitedFetch } from './rateLimiter.js';
import {
  fromAniListStatus,
  getCurrentAnimeSeason,
  inferAtmosphereKeyFromHex,
  stripHtmlTags,
  toAniListStatus,
} from './statusMap.js';

const ANILIST_GRAPHQL_URL = 'https://graphql.anilist.co';
const ANILIST_AUTH_URL = 'https://anilist.co/api/v2/oauth/authorize';
const ANILIST_TOKEN_URL = 'https://anilist.co/api/v2/oauth/token';

const MEDIA_CARD_FIELDS = `
  id
  idMal
  title {
    romaji
    english
    native
  }
  coverImage {
    extraLarge
    large
    color
  }
  bannerImage
  description(asHtml: false)
  format
  status
  episodes
  duration
  season
  seasonYear
  source
  meanScore
  averageScore
  popularity
  favourites
  genres
  studios(isMain: true) {
    nodes {
      id
      name
    }
  }
  nextAiringEpisode {
    episode
    airingAt
    timeUntilAiring
  }
  rankings {
    rank
    type
    allTime
    season
    year
  }
`;

const MEDIA_DETAIL_FIELDS = `
  ${MEDIA_CARD_FIELDS}
  streamingEpisodes {
    title
    thumbnail
    url
  }
  characters(sort: [ROLE, RELEVANCE], perPage: 8) {
    edges {
      role
      node {
        name {
          full
        }
      }
      voiceActors(language: JAPANESE, sort: [RELEVANCE]) {
        name {
          full
        }
      }
    }
  }
  relations {
    edges {
      relationType
      node {
        id
        idMal
        type
        format
        title {
          romaji
          english
        }
        coverImage {
          large
        }
      }
    }
  }
`;

interface AniListMediaRaw {
  id: number;
  idMal?: number | null;
  title: { romaji?: string | null; english?: string | null; native?: string | null };
  coverImage?: { extraLarge?: string | null; large?: string | null; color?: string | null };
  bannerImage?: string | null;
  description?: string | null;
  format?: string | null;
  status?: string | null;
  episodes?: number | null;
  duration?: number | null;
  season?: string | null;
  seasonYear?: number | null;
  source?: string | null;
  meanScore?: number | null;
  averageScore?: number | null;
  popularity?: number | null;
  genres?: string[] | null;
  studios?: { nodes?: Array<{ name?: string | null }> };
  nextAiringEpisode?: { episode: number; airingAt: number; timeUntilAiring: number } | null;
  rankings?: Array<{ rank: number; type: string; allTime: boolean; season?: string | null; year?: number | null }>;
  streamingEpisodes?: Array<{ title?: string | null; thumbnail?: string | null }>;
  characters?: {
    edges?: Array<{
      role?: string | null;
      node?: { name?: { full?: string | null } };
      voiceActors?: Array<{ name?: { full?: string | null } }>;
    }>;
  };
  relations?: {
    edges?: Array<{
      relationType?: string | null;
      node?: {
        id: number;
        idMal?: number | null;
        type?: string | null;
        format?: string | null;
        title?: { romaji?: string | null; english?: string | null };
        coverImage?: { large?: string | null };
      };
    }>;
  };
}

function formatAiringStatus(raw: string | null | undefined): string {
  switch (raw) {
    case 'RELEASING':
      return 'Airing';
    case 'FINISHED':
      return 'Finished';
    case 'NOT_YET_RELEASED':
      return 'Upcoming';
    case 'CANCELLED':
      return 'Cancelled';
    case 'HIATUS':
      return 'Hiatus';
    default:
      return 'Finished';
  }
}

function formatTimeUntil(seconds: number): string {
  if (seconds <= 0) return 'Airing now';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function normalizeAniListMedia(m: AniListMediaRaw): CanonicalAnime {
  const english = m.title.english?.trim() || m.title.romaji?.trim() || `AniList #${m.id}`;
  const romaji = m.title.romaji?.trim() || english;
  const nativeTitle = m.title.native?.trim() || romaji;
  const studios = (m.studios?.nodes ?? []).map((s) => s.name).filter((n): n is string => Boolean(n));
  const genres = (m.genres ?? []).filter(Boolean);
  const scoreRaw = m.averageScore ?? m.meanScore ?? 0;
  const score = Number((scoreRaw / 10).toFixed(1));
  const pop = m.popularity ?? 0;

  const ratedAll = m.rankings?.find((r) => r.type === 'RATED' && r.allTime)?.rank ?? 9999;
  const popAll = m.rankings?.find((r) => r.type === 'POPULAR' && r.allTime)?.rank ?? 9999;
  const seasonal = m.rankings?.find((r) => !r.allTime)?.rank ?? 9999;

  const totalEpisodes = m.episodes && m.episodes > 0 ? m.episodes : m.nextAiringEpisode ? m.nextAiringEpisode.episode : 12;
  const durationStr = m.duration ? `${m.duration}m` : '24m';
  const seasonLabel = m.season && m.seasonYear ? `${m.season} ${m.seasonYear}` : m.seasonYear ? String(m.seasonYear) : 'TBA';

  const poster = m.coverImage?.extraLarge || m.coverImage?.large || '/art/azure.jpg';
  const largeCover = m.coverImage?.extraLarge || m.coverImage?.large || poster;
  const banner = m.bannerImage || null;

  const episodes: EpisodeSummary[] = [];
  if (m.streamingEpisodes && m.streamingEpisodes.length > 0) {
    m.streamingEpisodes.forEach((se, idx) => {
      episodes.push({
        number: idx + 1,
        title: se.title?.trim() || `Episode ${idx + 1}`,
        duration: durationStr,
        aired: seasonLabel,
        synopsis: `${english} — Episode ${idx + 1}`,
        thumbnail: se.thumbnail ?? null,
      });
    });
  } else {
    const cap = Math.min(totalEpisodes, 50);
    for (let i = 1; i <= cap; i++) {
      episodes.push({
        number: i,
        title: `Episode ${String(i).padStart(2, '0')}`,
        duration: durationStr,
        aired: seasonLabel,
        synopsis: `${english} — Episode ${i}`,
      });
    }
  }

  const cast: CastSummary[] = (m.characters?.edges ?? [])
    .slice(0, 8)
    .map((edge) => ({
      character: edge.node?.name?.full || 'Character',
      role: edge.role || 'MAIN',
      name: edge.voiceActors?.[0]?.name?.full || 'TBA',
    }));

  const relations: AnimeRelation[] = (m.relations?.edges ?? [])
    .filter((edge) => edge.node?.type === 'ANIME')
    .slice(0, 8)
    .map((edge) => ({
      id: `al-${edge.node!.id}`,
      anilistId: edge.node!.id,
      malId: edge.node!.idMal ?? undefined,
      relationType: edge.relationType || 'RELATED',
      title: edge.node!.title?.english || edge.node!.title?.romaji || 'Related Anime',
      format: edge.node!.format ?? undefined,
      poster: edge.node!.coverImage?.large ?? undefined,
    }));

  const popLabel =
    pop >= 1_000_000
      ? `${(pop / 1_000_000).toFixed(1)}M popularity`
      : pop >= 1_000
        ? `${Math.round(pop / 1_000)}K popularity`
        : `${pop} popularity`;

  return {
    id: `al-${m.id}`,
    externalIds: {
      anilist: m.id,
      mal: m.idMal ?? undefined,
    },
    title: english,
    romajiTitle: romaji,
    nativeTitle,
    studio: (studios[0] ?? 'ANIME STUDIO').toUpperCase(),
    studios,
    artwork: poster,
    largeCover,
    bannerImage: banner,
    artworkProvider: 'anilist',
    alternativeArtworks: [
      ...(m.coverImage?.extraLarge
        ? [{ provider: 'anilist' as const, kind: 'poster' as const, url: m.coverImage.extraLarge, dominantColor: m.coverImage.color ?? null }]
        : []),
      ...(m.coverImage?.large && m.coverImage.large !== m.coverImage.extraLarge
        ? [{ provider: 'anilist' as const, kind: 'cover' as const, url: m.coverImage.large, dominantColor: m.coverImage.color ?? null }]
        : []),
      ...(m.bannerImage
        ? [{ provider: 'anilist' as const, kind: 'banner' as const, url: m.bannerImage }]
        : []),
    ],
    atmosphereKey: inferAtmosphereKeyFromHex(m.coverImage?.color, genres),
    dominantColor: m.coverImage?.color ?? null,
    score,
    popularity: pop,
    popularityRank: popAll,
    ratedRank: ratedAll,
    seasonalRank: seasonal,
    popularityLabel: popLabel,
    season: seasonLabel,
    seasonYear: m.seasonYear ?? null,
    format: m.format || 'TV',
    airingStatus: formatAiringStatus(m.status),
    duration: durationStr,
    source: (m.source || 'ORIGINAL').replace(/_/g, ' '),
    totalEpisodes,
    genres,
    synopsis: stripHtmlTags(m.description) || 'No synopsis available.',
    nextAiring: m.nextAiringEpisode
      ? `Ep ${m.nextAiringEpisode.episode} in ${formatTimeUntil(m.nextAiringEpisode.timeUntilAiring)}`
      : undefined,
    nextAiringAt: m.nextAiringEpisode?.airingAt ?? null,
    episodes,
    cast,
    relations,
  };
}

export async function graphqlRequest<T>(
  query: string,
  variables: Record<string, unknown> = {},
  accessToken?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await rateLimitedFetch('anilist', ANILIST_GRAPHQL_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  const json = (await res.json()) as { data?: T; errors?: Array<{ message: string; status?: number }> };
  if (!res.ok || json.errors?.length) {
    const msg = json.errors?.map((e) => e.message).join('; ') || `AniList HTTP ${res.status}`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  if (!json.data) {
    throw new Error('AniList returned empty data');
  }
  return json.data;
}

export async function getAniListTrending(page = 1, perPage = 16): Promise<CanonicalAnime[]> {
  const cacheKey = `anilist:trending:${page}:${perPage}`;
  const cached = getCachedJson<CanonicalAnime[]>(cacheKey);
  if (cached) return cached;

  const query = `
    query ($page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
          ${MEDIA_CARD_FIELDS}
        }
      }
    }
  `;
  const data = await graphqlRequest<{ Page: { media: AniListMediaRaw[] } }>(query, { page, perPage });
  const result = data.Page.media.map(normalizeAniListMedia);
  setCachedJson(cacheKey, 'anilist', result, 5 * 60 * 1000);
  return result;
}

export async function getAniListPopular(page = 1, perPage = 16): Promise<CanonicalAnime[]> {
  const cacheKey = `anilist:popular:${page}:${perPage}`;
  const cached = getCachedJson<CanonicalAnime[]>(cacheKey);
  if (cached) return cached;

  const query = `
    query ($page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
          ${MEDIA_CARD_FIELDS}
        }
      }
    }
  `;
  const data = await graphqlRequest<{ Page: { media: AniListMediaRaw[] } }>(query, { page, perPage });
  const result = data.Page.media.map(normalizeAniListMedia);
  setCachedJson(cacheKey, 'anilist', result, 10 * 60 * 1000);
  return result;
}

export async function getAniListSeasonal(
  season?: string,
  year?: number,
  page = 1,
  perPage = 18,
  sort: string = 'POPULARITY_DESC',
): Promise<CanonicalAnime[]> {
  const current = getCurrentAnimeSeason();
  const resolvedSeason = (season || current.season).toUpperCase();
  const resolvedYear = year || current.year;
  const cacheKey = `anilist:seasonal:${resolvedSeason}:${resolvedYear}:${sort}:${page}:${perPage}`;
  const cached = getCachedJson<CanonicalAnime[]>(cacheKey);
  if (cached) return cached;

  const query = `
    query ($season: MediaSeason, $year: Int, $sort: [MediaSort], $page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        media(type: ANIME, season: $season, seasonYear: $year, sort: $sort, isAdult: false) {
          ${MEDIA_CARD_FIELDS}
        }
      }
    }
  `;
  const data = await graphqlRequest<{ Page: { media: AniListMediaRaw[] } }>(query, {
    season: resolvedSeason,
    year: resolvedYear,
    sort: [sort],
    page,
    perPage,
  });
  const result = data.Page.media.map(normalizeAniListMedia);
  setCachedJson(cacheKey, 'anilist', result, 10 * 60 * 1000);
  return result;
}

export async function getAniListGenres(): Promise<string[]> {
  const cacheKey = 'anilist:genres';
  const cached = getCachedJson<string[]>(cacheKey);
  if (cached) return cached;

  const data = await graphqlRequest<{ GenreCollection: string[] }>('{ GenreCollection }');
  const genres = data.GenreCollection.filter((g) => g !== 'Hentai');
  setCachedJson(cacheKey, 'anilist', genres, 24 * 60 * 60 * 1000);
  return genres;
}

export async function searchAniListAnime(opts: {
  query?: string;
  genre?: string;
  season?: string;
  year?: number;
  format?: string;
  sort?: string;
  page?: number;
  perPage?: number;
}): Promise<CanonicalAnime[]> {
  const cacheKey = `anilist:search:${JSON.stringify(opts)}`;
  const cached = getCachedJson<CanonicalAnime[]>(cacheKey);
  if (cached) return cached;

  const query = `
    query (
      $search: String,
      $genre: String,
      $season: MediaSeason,
      $year: Int,
      $format: MediaFormat,
      $sort: [MediaSort],
      $page: Int,
      $perPage: Int
    ) {
      Page(page: $page, perPage: $perPage) {
        media(
          type: ANIME,
          search: $search,
          genre: $genre,
          season: $season,
          seasonYear: $year,
          format: $format,
          sort: $sort,
          isAdult: false
        ) {
          ${MEDIA_CARD_FIELDS}
        }
      }
    }
  `;

  const sortMap: Record<string, string> = {
    trending: 'TRENDING_DESC',
    popular: 'POPULARITY_DESC',
    score: 'SCORE_DESC',
    newest: 'START_DATE_DESC',
  };

  const variables: Record<string, unknown> = {
    page: opts.page ?? 1,
    perPage: opts.perPage ?? 20,
    sort: [sortMap[opts.sort ?? 'popular'] ?? opts.sort ?? 'POPULARITY_DESC'],
  };
  if (opts.query?.trim()) variables.search = opts.query.trim();
  if (opts.genre && opts.genre !== 'All') variables.genre = opts.genre;
  if (opts.season && opts.season !== 'ALL') variables.season = opts.season.toUpperCase();
  if (opts.year) variables.year = opts.year;
  if (opts.format && opts.format !== 'All') variables.format = opts.format.toUpperCase();

  const data = await graphqlRequest<{ Page: { media: AniListMediaRaw[] } }>(query, variables);
  const result = data.Page.media.map(normalizeAniListMedia);
  setCachedJson(cacheKey, 'anilist', result, 5 * 60 * 1000);
  return result;
}

export async function getAniListAnimeDetails(anilistId: number): Promise<CanonicalAnime> {
  const cacheKey = `anilist:detail:${anilistId}`;
  const cached = getCachedJson<CanonicalAnime>(cacheKey);
  if (cached) return cached;

  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        ${MEDIA_DETAIL_FIELDS}
      }
    }
  `;
  const data = await graphqlRequest<{ Media: AniListMediaRaw }>(query, { id: anilistId });
  const result = normalizeAniListMedia(data.Media);
  setCachedJson(cacheKey, 'anilist', result, 15 * 60 * 1000);
  return result;
}

export async function getAniListAnimeByMalId(malId: number): Promise<CanonicalAnime | null> {
  const cacheKey = `anilist:byMal:${malId}`;
  const cached = getCachedJson<CanonicalAnime>(cacheKey);
  if (cached) return cached;

  try {
    const query = `
      query ($idMal: Int) {
        Media(idMal: $idMal, type: ANIME) {
          ${MEDIA_DETAIL_FIELDS}
        }
      }
    `;
    const data = await graphqlRequest<{ Media: AniListMediaRaw }>(query, { idMal: malId });
    const result = normalizeAniListMedia(data.Media);
    setCachedJson(cacheKey, 'anilist', result, 15 * 60 * 1000);
    return result;
  } catch {
    return null;
  }
}

export function buildAniListAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: config.anilist.clientId,
    redirect_uri: config.anilist.redirectUri,
    response_type: 'code',
    state,
  });
  return `${ANILIST_AUTH_URL}?${params.toString()}`;
}

export async function exchangeAniListCode(code: string): Promise<{
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number;
}> {
  const res = await rateLimitedFetch('anilist', ANILIST_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: config.anilist.clientId,
      client_secret: config.anilist.clientSecret,
      redirect_uri: config.anilist.redirectUri,
      code,
    }),
  });
  const json = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    message?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(json.message || json.error || `AniList OAuth error (${res.status})`);
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? null,
    expiresIn: json.expires_in ?? 31536000,
  };
}

export async function getAniListViewer(accessToken: string): Promise<{
  id: number;
  name: string;
  avatar?: string | null;
}> {
  const data = await graphqlRequest<{
    Viewer: { id: number; name: string; avatar?: { large?: string | null } };
  }>('{ Viewer { id name avatar { large } } }', {}, accessToken);
  return {
    id: data.Viewer.id,
    name: data.Viewer.name,
    avatar: data.Viewer.avatar?.large ?? null,
  };
}

export async function fetchAniListUserList(
  accessToken: string,
  userId: number,
): Promise<ProviderAnimeListEntry[]> {
  const query = `
    query ($userId: Int) {
      MediaListCollection(userId: $userId, type: ANIME) {
        lists {
          name
          entries {
            id
            mediaId
            status
            score(format: POINT_10_DECIMAL)
            progress
            notes
            updatedAt
            startedAt { year month day }
            completedAt { year month day }
            media {
              id
              idMal
              episodes
              title { romaji english }
              coverImage { extraLarge large }
            }
          }
        }
      }
      Viewer {
        favourites {
          anime {
            nodes {
              id
            }
          }
        }
      }
    }
  `;

  const data = await graphqlRequest<{
    MediaListCollection: {
      lists: Array<{
        name: string;
        entries: Array<{
          id: number;
          mediaId: number;
          status: string;
          score: number;
          progress: number;
          notes?: string | null;
          updatedAt?: number | null;
          startedAt?: { year?: number | null; month?: number | null; day?: number | null };
          completedAt?: { year?: number | null; month?: number | null; day?: number | null };
          media: {
            id: number;
            idMal?: number | null;
            episodes?: number | null;
            title: { romaji?: string | null; english?: string | null };
            coverImage?: { extraLarge?: string | null; large?: string | null };
          };
        }>;
      }>;
    };
    Viewer?: {
      favourites?: {
        anime?: {
          nodes?: Array<{ id: number }>;
        };
      };
    };
  }>(query, { userId }, accessToken);

  const favIds = new Set(
    (data.Viewer?.favourites?.anime?.nodes ?? []).map((n) => n.id),
  );

  const toDateStr = (d?: { year?: number | null; month?: number | null; day?: number | null }) => {
    if (!d?.year) return null;
    const m = String(d.month ?? 1).padStart(2, '0');
    const day = String(d.day ?? 1).padStart(2, '0');
    return `${d.year}-${m}-${day}`;
  };

  const map = new Map<number, ProviderAnimeListEntry>();
  for (const list of data.MediaListCollection.lists) {
    for (const e of list.entries) {
      if (map.has(e.mediaId)) continue;
      map.set(e.mediaId, {
        provider: 'anilist',
        externalMediaId: String(e.mediaId),
        externalEntryId: String(e.id),
        anilistId: e.media.id,
        malId: e.media.idMal ?? undefined,
        title: e.media.title.english || e.media.title.romaji || `AniList #${e.mediaId}`,
        romajiTitle: e.media.title.romaji || undefined,
        status: fromAniListStatus(e.status),
        watchedEpisodes: e.progress ?? 0,
        totalEpisodes: e.media.episodes ?? Math.max(e.progress ?? 0, 12),
        personalRating: e.score > 0 ? e.score : null,
        isFavourite: favIds.has(e.mediaId),
        startDate: toDateStr(e.startedAt),
        finishDate: toDateStr(e.completedAt),
        notes: e.notes ?? '',
        updatedAt: e.updatedAt ? new Date(e.updatedAt * 1000).toISOString() : null,
        posterUrl: e.media.coverImage?.extraLarge || e.media.coverImage?.large || null,
      });
    }
  }
  return [...map.values()];
}

export async function saveAniListEntry(
  accessToken: string,
  payload: {
    mediaId: number;
    status: UnifiedWatchStatus;
    progress: number;
    score?: number | null;
    notes?: string;
    startDate?: string | null;
    finishDate?: string | null;
  },
): Promise<{ entryId: number }> {
  const parseDate = (iso?: string | null) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
    const [y, m, d] = iso.split('-').map(Number);
    return { year: y, month: m, day: d };
  };

  const mutation = `
    mutation (
      $mediaId: Int,
      $status: MediaListStatus,
      $progress: Int,
      $score: Float,
      $notes: String,
      $startedAt: FuzzyDateInput,
      $completedAt: FuzzyDateInput
    ) {
      SaveMediaListEntry(
        mediaId: $mediaId,
        status: $status,
        progress: $progress,
        score: $score,
        notes: $notes,
        startedAt: $startedAt,
        completedAt: $completedAt
      ) {
        id
      }
    }
  `;

  const data = await graphqlRequest<{ SaveMediaListEntry: { id: number } }>(
    mutation,
    {
      mediaId: payload.mediaId,
      status: toAniListStatus(payload.status),
      progress: payload.progress,
      score: payload.score ?? undefined,
      notes: payload.notes ?? undefined,
      startedAt: parseDate(payload.startDate),
      completedAt: parseDate(payload.finishDate),
    },
    accessToken,
  );
  return { entryId: data.SaveMediaListEntry.id };
}

export async function deleteAniListEntry(accessToken: string, entryId: number): Promise<boolean> {
  const mutation = `
    mutation ($id: Int) {
      DeleteMediaListEntry(id: $id) {
        deleted
      }
    }
  `;
  const data = await graphqlRequest<{ DeleteMediaListEntry: { deleted: boolean } }>(
    mutation,
    { id: entryId },
    accessToken,
  );
  return data.DeleteMediaListEntry.deleted;
}

export async function toggleAniListFavourite(accessToken: string, animeId: number): Promise<void> {
  const mutation = `
    mutation ($animeId: Int) {
      ToggleFavourite(animeId: $animeId) {
        anime {
          nodes { id }
        }
      }
    }
  `;
  await graphqlRequest(mutation, { animeId }, accessToken);
}
