import crypto from 'node:crypto';
import { getDb } from '../db/database.js';
import { normalizeUnifiedStatus } from '../providers/statusMap.js';
import type { CanonicalAnime, UnifiedWatchStatus, UserLibraryItem } from '../types/domain.js';
import { getCanonicalAnimeDetails, loadLocalAnimeById, saveCanonicalAnime } from './catalogService.js';

export interface HydratedLibraryEntry extends UserLibraryItem {
  anime: CanonicalAnime;
}

export function getUserLibrary(
  userId = 'default-user',
  filters: {
    status?: string;
    favouriteOnly?: boolean;
    customList?: string;
    sort?: 'updated' | 'score' | 'title' | 'progress';
  } = {},
): HydratedLibraryEntry[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM library_entries WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as Array<Record<string, unknown>>;

  const entries: HydratedLibraryEntry[] = [];
  for (const r of rows) {
    const anime = loadLocalAnimeById(String(r.anime_id));
    if (!anime) continue;

    const customLists: string[] = JSON.parse(String(r.custom_lists_json || '[]'));
    const status = normalizeUnifiedStatus(String(r.status));
    const isFavourite = Number(r.is_favourite) === 1;

    if (filters.status && filters.status !== 'All' && status !== filters.status) continue;
    if (filters.favouriteOnly && !isFavourite) continue;
    if (filters.customList && filters.customList !== 'All' && !customLists.includes(filters.customList)) {
      continue;
    }

    entries.push({
      id: String(r.id),
      userId: String(r.user_id),
      animeId: String(r.anime_id),
      status,
      watchedEpisodes: Number(r.watched_episodes ?? 0),
      totalEpisodes: Number(r.total_episodes ?? anime.totalEpisodes),
      personalRating: r.personal_rating !== null && r.personal_rating !== undefined ? Number(r.personal_rating) : null,
      isFavourite,
      startDate: (r.start_date as string | null) ?? null,
      finishDate: (r.finish_date as string | null) ?? null,
      notes: String(r.notes ?? ''),
      customLists,
      anilistEntryId: r.anilist_entry_id ? Number(r.anilist_entry_id) : null,
      kitsuEntryId: (r.kitsu_entry_id as string | null) ?? null,
      updatedAt: String(r.updated_at),
      lastSyncedAt: (r.last_synced_at as string | null) ?? null,
      anime,
    });
  }

  if (filters.sort === 'score') {
    entries.sort((a, b) => (b.personalRating ?? b.anime.score) - (a.personalRating ?? a.anime.score));
  } else if (filters.sort === 'title') {
    entries.sort((a, b) => a.anime.title.localeCompare(b.anime.title));
  } else if (filters.sort === 'progress') {
    entries.sort((a, b) => b.watchedEpisodes - a.watchedEpisodes);
  }

  return entries;
}

export async function upsertLibraryEntry(
  userId = 'default-user',
  payload: {
    animeId: string;
    status?: UnifiedWatchStatus;
    watchedEpisodes?: number;
    personalRating?: number | null;
    isFavourite?: boolean;
    startDate?: string | null;
    finishDate?: string | null;
    notes?: string;
    customLists?: string[];
    toggleCustomList?: string;
    anilistEntryId?: number | null;
    kitsuEntryId?: string | null;
  },
): Promise<HydratedLibraryEntry> {
  const db = getDb();
  let anime = loadLocalAnimeById(payload.animeId);
  if (!anime) {
    anime = await getCanonicalAnimeDetails(payload.animeId, { enrichArtwork: false });
    if (!anime) throw new Error(`Anime not found: ${payload.animeId}`);
    saveCanonicalAnime(anime);
  }

  const existing = db
    .prepare('SELECT * FROM library_entries WHERE user_id = ? AND anime_id = ?')
    .get(userId, anime.id) as Record<string, unknown> | undefined;

  const totalEpisodes = anime.totalEpisodes || 12;
  const currentWatched = existing ? Number(existing.watched_episodes ?? 0) : 0;
  const rawWatched = payload.watchedEpisodes !== undefined ? payload.watchedEpisodes : currentWatched;
  const watchedEpisodes = Math.max(0, Math.min(totalEpisodes, Math.round(rawWatched)));

  let status: UnifiedWatchStatus = payload.status
    ? normalizeUnifiedStatus(payload.status)
    : existing
      ? normalizeUnifiedStatus(String(existing.status))
      : 'Watching';

  if (watchedEpisodes >= totalEpisodes && totalEpisodes > 0 && payload.status === undefined) {
    status = 'Completed';
  } else if (status === 'Completed' && payload.watchedEpisodes === undefined) {
    // Keep provided watched or auto-complete
  }

  const finalWatched = status === 'Completed' && payload.watchedEpisodes === undefined
    ? totalEpisodes
    : watchedEpisodes;

  let customLists: string[] = existing ? JSON.parse(String(existing.custom_lists_json || '[]')) : [];
  if (payload.customLists) {
    customLists = [...new Set(payload.customLists)];
  }
  if (payload.toggleCustomList) {
    if (customLists.includes(payload.toggleCustomList)) {
      customLists = customLists.filter((x) => x !== payload.toggleCustomList);
    } else {
      customLists = [...customLists, payload.toggleCustomList];
    }
  }

  const personalRating =
    payload.personalRating !== undefined
      ? payload.personalRating === null
        ? null
        : Math.max(0, Math.min(10, Number(payload.personalRating)))
      : existing && existing.personal_rating !== null
        ? Number(existing.personal_rating)
        : null;

  const isFavourite =
    payload.isFavourite !== undefined
      ? payload.isFavourite
      : existing
        ? Number(existing.is_favourite) === 1
        : false;

  const today = new Date().toISOString().slice(0, 10);
  const startDate =
    payload.startDate !== undefined
      ? payload.startDate
      : (existing?.start_date as string | null) ?? (finalWatched > 0 ? today : null);
  const finishDate =
    payload.finishDate !== undefined
      ? payload.finishDate
      : (existing?.finish_date as string | null) ?? (status === 'Completed' ? today : null);

  const notes =
    payload.notes !== undefined ? payload.notes : String(existing?.notes ?? '');
  const now = new Date().toISOString();
  const id = existing ? String(existing.id) : `lib-${crypto.randomUUID()}`;

  db.prepare(
    `INSERT INTO library_entries (
      id, user_id, anime_id, status, watched_episodes, total_episodes,
      personal_rating, is_favourite, start_date, finish_date, notes,
      custom_lists_json, anilist_entry_id, kitsu_entry_id, updated_at, last_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, anime_id) DO UPDATE SET
      status = excluded.status,
      watched_episodes = excluded.watched_episodes,
      total_episodes = excluded.total_episodes,
      personal_rating = excluded.personal_rating,
      is_favourite = excluded.is_favourite,
      start_date = excluded.start_date,
      finish_date = excluded.finish_date,
      notes = excluded.notes,
      custom_lists_json = excluded.custom_lists_json,
      anilist_entry_id = COALESCE(excluded.anilist_entry_id, library_entries.anilist_entry_id),
      kitsu_entry_id = COALESCE(excluded.kitsu_entry_id, library_entries.kitsu_entry_id),
      updated_at = excluded.updated_at`,
  ).run(
    id,
    userId,
    anime.id,
    status,
    finalWatched,
    totalEpisodes,
    personalRating,
    isFavourite ? 1 : 0,
    startDate,
    finishDate,
    notes,
    JSON.stringify(customLists),
    payload.anilistEntryId ?? (existing?.anilist_entry_id ? Number(existing.anilist_entry_id) : null),
    payload.kitsuEntryId ?? (existing?.kitsu_entry_id ? String(existing.kitsu_entry_id) : null),
    now,
    (existing?.last_synced_at as string | null) ?? null,
  );

  // Record watch history
  db.prepare(
    `INSERT INTO watch_history (id, user_id, anime_id, anime_title, artwork, action, detail, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    `wh-${crypto.randomUUID()}`,
    userId,
    anime.id,
    anime.title,
    anime.artwork,
    `Updated Episode ${String(finalWatched).padStart(2, '0')} · ${anime.title}`,
    `${status}${personalRating ? ` · Rated ★ ${personalRating}` : ''}`,
    now,
  );

  const hydrated = getUserLibrary(userId).find((item) => item.animeId === anime!.id);
  if (!hydrated) throw new Error('Failed to retrieve saved library entry');
  return hydrated;
}

export function deleteLibraryEntry(userId = 'default-user', animeId: string): boolean {
  const db = getDb();
  const res = db
    .prepare('DELETE FROM library_entries WHERE user_id = ? AND anime_id = ?')
    .run(userId, animeId);
  return res.changes > 0;
}

export function getWatchHistory(userId = 'default-user', limit = 25): Array<{
  id: string;
  animeId: string;
  animeTitle: string;
  artwork: string;
  timestamp: string;
  action: string;
  detail: string;
}> {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM watch_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(userId, limit) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    animeId: String(r.anime_id),
    animeTitle: String(r.anime_title),
    artwork: String(r.artwork),
    timestamp: new Date(String(r.created_at)).toLocaleString(),
    action: String(r.action),
    detail: String(r.detail),
  }));
}

export function getAnimeComments(animeId: string): Array<{
  id: string;
  author: string;
  timestamp: string;
  text: string;
  likes: number;
}> {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM comments WHERE anime_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(animeId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    author: String(r.author),
    timestamp: new Date(String(r.created_at)).toLocaleString(),
    text: String(r.text),
    likes: Number(r.likes ?? 1),
  }));
}

export function addAnimeComment(
  userId = 'default-user',
  animeId: string,
  text: string,
  author?: string,
): { id: string; author: string; timestamp: string; text: string; likes: number } {
  const db = getDb();
  const userRow = db.prepare('SELECT username FROM users WHERE id = ?').get(userId) as
    | { username: string }
    | undefined;
  const resolvedAuthor = author || userRow?.username || 'Kairos_User';
  const now = new Date().toISOString();
  const id = `cm-${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO comments (id, user_id, anime_id, author, text, likes, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
  ).run(id, userId, animeId, resolvedAuthor, text, now);

  return { id, author: resolvedAuthor, timestamp: 'Just now', text, likes: 1 };
}
