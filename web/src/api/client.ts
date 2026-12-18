import type {
  AnimeEntry,
  CommentItem,
  ConflictPolicy,
  ProviderConnectionView,
  SyncConflict,
  WatchHistoryItem,
  WatchStatus,
} from '../types/anime';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...((init.headers as Record<string, string>) || {}),
    },
  });
  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const errObj = json as { error?: string };
    throw new Error(errObj.error || `Request failed (${res.status})`);
  }
  return json as T;
}

export interface RawLibraryEntry {
  id: string;
  animeId: string;
  status: WatchStatus;
  watchedEpisodes: number;
  totalEpisodes: number;
  personalRating: number | null;
  isFavourite: boolean;
  startDate: string | null;
  finishDate: string | null;
  notes: string;
  customLists: string[];
  updatedAt: string;
  lastSyncedAt: string | null;
  anime: Omit<AnimeEntry, 'watchedEpisodes' | 'status' | 'customLists' | 'comments'>;
}

export function mergeAnimeWithLibrary(
  raw: Omit<AnimeEntry, 'watchedEpisodes' | 'status' | 'customLists' | 'comments'> & {
    watchedEpisodes?: number;
    status?: WatchStatus;
    customLists?: string[];
    comments?: CommentItem[];
  },
  lib?: RawLibraryEntry | null,
): AnimeEntry {
  return {
    ...raw,
    watchedEpisodes: lib ? lib.watchedEpisodes : raw.watchedEpisodes ?? 0,
    status: lib ? lib.status : raw.status ?? 'Planning to Watch',
    inLibrary: Boolean(lib),
    personalRating: lib ? lib.personalRating : raw.personalRating ?? null,
    isFavourite: lib ? lib.isFavourite : raw.isFavourite ?? false,
    startDate: lib ? lib.startDate : raw.startDate ?? null,
    finishDate: lib ? lib.finishDate : raw.finishDate ?? null,
    notes: lib ? lib.notes : raw.notes ?? '',
    customLists: lib ? lib.customLists : raw.customLists ?? [],
    comments: raw.comments ?? [],
  };
}

export async function fetchHomeFeed(): Promise<{
  trending: AnimeEntry[];
  popular: AnimeEntry[];
  seasonal: AnimeEntry[];
  recommendations: AnimeEntry[];
  genres: string[];
}> {
  const data = await apiFetch<{
    trending: AnimeEntry[];
    popular: AnimeEntry[];
    seasonal: AnimeEntry[];
    recommendations: AnimeEntry[];
    genres: string[];
  }>('/home');
  return {
    trending: data.trending.map((a) => mergeAnimeWithLibrary(a)),
    popular: data.popular.map((a) => mergeAnimeWithLibrary(a)),
    seasonal: data.seasonal.map((a) => mergeAnimeWithLibrary(a)),
    recommendations: data.recommendations.map((a) => mergeAnimeWithLibrary(a)),
    genres: data.genres,
  };
}

export async function fetchDiscoverAnime(params: {
  genre?: string;
  season?: string;
  year?: number;
  format?: string;
  sort?: string;
  page?: number;
}): Promise<AnimeEntry[]> {
  const qs = new URLSearchParams();
  if (params.genre && params.genre !== 'All') qs.set('genre', params.genre);
  if (params.season && params.season !== 'ALL') qs.set('season', params.season);
  if (params.year) qs.set('year', String(params.year));
  if (params.format && params.format !== 'All') qs.set('format', params.format);
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));

  const data = await apiFetch<{ items: AnimeEntry[] }>(`/discover?${qs.toString()}`);
  return data.items.map((a) => mergeAnimeWithLibrary(a));
}

export async function searchAnimeApi(params: {
  q?: string;
  genre?: string;
  format?: string;
  sort?: string;
}): Promise<AnimeEntry[]> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.genre && params.genre !== 'All') qs.set('genre', params.genre);
  if (params.format && params.format !== 'All') qs.set('format', params.format);
  if (params.sort) qs.set('sort', params.sort);

  const data = await apiFetch<{ items: AnimeEntry[] }>(`/search?${qs.toString()}`);
  return data.items.map((a) => mergeAnimeWithLibrary(a));
}

export async function fetchAnimeDetailsApi(id: string): Promise<AnimeEntry> {
  const data = await apiFetch<{
    anime: AnimeEntry;
    comments: CommentItem[];
    libraryEntry: RawLibraryEntry | null;
  }>(`/anime/${encodeURIComponent(id)}`);
  return mergeAnimeWithLibrary({ ...data.anime, comments: data.comments }, data.libraryEntry);
}

export async function postAnimeCommentApi(animeId: string, text: string): Promise<CommentItem> {
  const data = await apiFetch<{ comment: CommentItem }>(
    `/anime/${encodeURIComponent(animeId)}/comments`,
    { method: 'POST', body: JSON.stringify({ text }) },
  );
  return data.comment;
}

export async function fetchLibraryApi(): Promise<{
  items: RawLibraryEntry[];
  history: WatchHistoryItem[];
}> {
  return apiFetch('/library');
}

export async function upsertLibraryEntryApi(
  animeId: string,
  payload: {
    status?: WatchStatus;
    watchedEpisodes?: number;
    personalRating?: number | null;
    isFavourite?: boolean;
    startDate?: string | null;
    finishDate?: string | null;
    notes?: string;
    customLists?: string[];
    toggleCustomList?: string;
    autoPush?: boolean;
  },
): Promise<{ entry: RawLibraryEntry; pushWarnings: string[] }> {
  return apiFetch(`/library/${encodeURIComponent(animeId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteLibraryEntryApi(animeId: string, syncRemote = false): Promise<void> {
  await apiFetch(`/library/${encodeURIComponent(animeId)}?syncRemote=${syncRemote}`, {
    method: 'DELETE',
  });
}

export async function exportLibraryJsonApi(): Promise<unknown> {
  return apiFetch('/library/export');
}

export async function importLibraryJsonApi(entries: unknown[]): Promise<{ imported: number; skipped: number }> {
  return apiFetch('/library/import', {
    method: 'POST',
    body: JSON.stringify({ entries }),
  });
}

export async function fetchProvidersStateApi(): Promise<{
  providers: ProviderConnectionView[];
  policy: ConflictPolicy;
  conflicts: SyncConflict[];
}> {
  return apiFetch('/providers');
}

export async function setConflictPolicyApi(policy: ConflictPolicy): Promise<{ policy: ConflictPolicy }> {
  return apiFetch('/providers/policy', {
    method: 'PUT',
    body: JSON.stringify({ policy }),
  });
}

export async function startOAuthApi(provider: 'anilist' | 'mal'): Promise<{ authorizeUrl: string }> {
  return apiFetch(`/auth/${provider}/start`);
}

export async function loginKitsuApi(username: string, password: string): Promise<{ ok: boolean; username: string }> {
  return apiFetch('/auth/kitsu/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function disconnectProviderApi(provider: 'anilist' | 'mal' | 'kitsu'): Promise<{ providers: ProviderConnectionView[] }> {
  return apiFetch(`/providers/${provider}/disconnect`, { method: 'POST' });
}

export async function syncProviderApi(
  provider: 'anilist' | 'mal' | 'kitsu',
  direction: 'import' | 'export' | 'bidirectional' = 'bidirectional',
): Promise<{
  providers: ProviderConnectionView[];
  conflicts: SyncConflict[];
  summary: Record<string, number>;
}> {
  return apiFetch(`/sync/${provider}`, {
    method: 'POST',
    body: JSON.stringify({ direction }),
  });
}

export async function syncAllProvidersApi(): Promise<{
  providers: ProviderConnectionView[];
  conflicts: SyncConflict[];
}> {
  return apiFetch('/sync', { method: 'POST' });
}

export async function resolveConflictApi(
  conflictId: string,
  choice: 'keep_local' | 'keep_remote' | 'merge',
): Promise<{ conflicts: SyncConflict[] }> {
  return apiFetch(`/sync/conflicts/${encodeURIComponent(conflictId)}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ choice }),
  });
}
