import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType };

let dbInstance: DatabaseSyncType | null = null;

export function getDb(customPath?: string): DatabaseSyncType {
  if (dbInstance) return dbInstance;
  const targetPath = customPath ?? config.dbPath;
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  dbInstance = db;
  return db;
}

export function resetDbForTests(customPath = ':memory:'): DatabaseSyncType {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore
    }
    dbInstance = null;
  }
  return getDb(customPath);
}

function initSchema(db: DatabaseSyncType): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '/art/avatar.jpg',
      sync_conflict_policy TEXT NOT NULL DEFAULT 'ask',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS provider_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      external_user_id TEXT,
      external_username TEXT,
      access_token_enc TEXT,
      refresh_token_enc TEXT,
      expires_at INTEGER,
      scopes TEXT,
      status TEXT NOT NULL DEFAULT 'disconnected',
      connected_at TEXT,
      last_sync_at TEXT,
      UNIQUE(user_id, provider),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS oauth_states (
      state TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      code_verifier TEXT,
      redirect_uri TEXT,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS anime_catalog (
      id TEXT PRIMARY KEY,
      anilist_id INTEGER,
      mal_id INTEGER,
      kitsu_id INTEGER,
      tmdb_id INTEGER,
      title_english TEXT NOT NULL,
      title_romaji TEXT NOT NULL,
      title_native TEXT NOT NULL DEFAULT '',
      synopsis TEXT NOT NULL DEFAULT '',
      studio TEXT NOT NULL DEFAULT 'Unknown Studio',
      studios_json TEXT NOT NULL DEFAULT '[]',
      format TEXT NOT NULL DEFAULT 'TV',
      airing_status TEXT NOT NULL DEFAULT 'Finished',
      season TEXT NOT NULL DEFAULT '',
      season_year INTEGER,
      episodes_total INTEGER NOT NULL DEFAULT 12,
      duration_mins INTEGER NOT NULL DEFAULT 24,
      source TEXT NOT NULL DEFAULT 'Original',
      score REAL NOT NULL DEFAULT 0,
      popularity INTEGER NOT NULL DEFAULT 0,
      popularity_rank INTEGER NOT NULL DEFAULT 9999,
      rated_rank INTEGER NOT NULL DEFAULT 9999,
      seasonal_rank INTEGER NOT NULL DEFAULT 9999,
      next_airing_ep INTEGER,
      next_airing_at INTEGER,
      atmosphere_key TEXT NOT NULL DEFAULT 'azure',
      dominant_color TEXT,
      genres_json TEXT NOT NULL DEFAULT '[]',
      categories_json TEXT NOT NULL DEFAULT '[]',
      episodes_json TEXT NOT NULL DEFAULT '[]',
      cast_json TEXT NOT NULL DEFAULT '[]',
      relations_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_anime_anilist ON anime_catalog(anilist_id);
    CREATE INDEX IF NOT EXISTS idx_anime_mal ON anime_catalog(mal_id);
    CREATE INDEX IF NOT EXISTS idx_anime_kitsu ON anime_catalog(kitsu_id);
    CREATE INDEX IF NOT EXISTS idx_anime_title ON anime_catalog(title_english, title_romaji);

    CREATE TABLE IF NOT EXISTS artwork_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      anime_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      kind TEXT NOT NULL,
      url TEXT NOT NULL,
      width INTEGER,
      height INTEGER,
      is_valid INTEGER NOT NULL DEFAULT 1,
      priority_score INTEGER NOT NULL DEFAULT 0,
      dominant_color TEXT,
      checked_at TEXT NOT NULL,
      UNIQUE(anime_id, url),
      FOREIGN KEY (anime_id) REFERENCES anime_catalog(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_artwork_anime ON artwork_assets(anime_id, kind, priority_score DESC);

    CREATE TABLE IF NOT EXISTS library_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      anime_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Watching',
      watched_episodes INTEGER NOT NULL DEFAULT 0,
      total_episodes INTEGER NOT NULL DEFAULT 12,
      personal_rating REAL,
      is_favourite INTEGER NOT NULL DEFAULT 0,
      start_date TEXT,
      finish_date TEXT,
      notes TEXT NOT NULL DEFAULT '',
      custom_lists_json TEXT NOT NULL DEFAULT '[]',
      anilist_entry_id INTEGER,
      kitsu_entry_id TEXT,
      updated_at TEXT NOT NULL,
      last_synced_at TEXT,
      UNIQUE(user_id, anime_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (anime_id) REFERENCES anime_catalog(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_library_user_status ON library_entries(user_id, status);

    CREATE TABLE IF NOT EXISTS watch_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      anime_id TEXT NOT NULL,
      anime_title TEXT NOT NULL,
      artwork TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_history_user_time ON watch_history(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      anime_id TEXT NOT NULL,
      author TEXT NOT NULL,
      text TEXT NOT NULL,
      likes INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_comments_anime ON comments(anime_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS sync_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      direction TEXT NOT NULL,
      imported_count INTEGER NOT NULL DEFAULT 0,
      exported_count INTEGER NOT NULL DEFAULT 0,
      conflicts_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_conflicts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      anime_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      local_snapshot_json TEXT NOT NULL,
      remote_snapshot_json TEXT NOT NULL,
      resolution_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      FOREIGN KEY (anime_id) REFERENCES anime_catalog(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_conflicts_user_status ON sync_conflicts(user_id, resolution_status);

    CREATE TABLE IF NOT EXISTS api_cache (
      cache_key TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO users (id, username, avatar_url, sync_conflict_policy, created_at)
     VALUES ('default-user', 'Kairos_User', '/art/avatar.jpg', 'ask', ?)`,
  ).run(now);
}

export function getCachedJson<T>(key: string): T | null {
  const db = getDb();
  const row = db
    .prepare('SELECT payload_json, expires_at FROM api_cache WHERE cache_key = ?')
    .get(key) as { payload_json: string; expires_at: number } | undefined;
  if (!row) return null;
  if (Date.now() > row.expires_at) {
    db.prepare('DELETE FROM api_cache WHERE cache_key = ?').run(key);
    return null;
  }
  try {
    return JSON.parse(row.payload_json) as T;
  } catch {
    return null;
  }
}

export function setCachedJson(key: string, provider: string, payload: unknown, ttlMs: number): void {
  const db = getDb();
  const now = Date.now();
  db.prepare(
    `INSERT INTO api_cache (cache_key, provider, payload_json, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(cache_key) DO UPDATE SET
       payload_json = excluded.payload_json,
       expires_at = excluded.expires_at,
       created_at = excluded.created_at`,
  ).run(key, provider, JSON.stringify(payload), now + ttlMs, now);
}
