import crypto from 'node:crypto';
import { config } from '../config.js';
import { getDb } from '../db/database.js';
import {
  fetchAniListUserList,
  saveAniListEntry,
  toggleAniListFavourite,
} from '../providers/anilist.js';
import {
  findLocalAnimeByExternalIds,
  resolveCrossProviderIds,
} from '../providers/idMapper.js';
import {
  fetchKitsuUserLibrary,
  refreshKitsuToken,
  saveKitsuLibraryEntry,
} from '../providers/kitsu.js';
import {
  fetchMalUserAnimeList,
  refreshMalToken,
  updateMalListStatus,
} from '../providers/mal.js';
import type {
  ProviderAnimeListEntry,
  ProviderConnectionView,
  ProviderId,
  SyncConflict,
  UnifiedWatchStatus,
} from '../types/domain.js';
import { decryptSecret, encryptSecret } from '../utils/crypto.js';
import { getCanonicalAnimeDetails, saveCanonicalAnime } from './catalogService.js';
import { getUserLibrary, upsertLibraryEntry } from './libraryService.js';

export type ConflictPolicy = 'ask' | 'prefer_local' | 'prefer_remote';

export function getSyncConflictPolicy(userId = 'default-user'): ConflictPolicy {
  const db = getDb();
  const row = db
    .prepare('SELECT sync_conflict_policy FROM users WHERE id = ?')
    .get(userId) as { sync_conflict_policy?: string } | undefined;
  const val = row?.sync_conflict_policy;
  if (val === 'prefer_local' || val === 'prefer_remote' || val === 'ask') return val;
  return 'ask';
}

export function setSyncConflictPolicy(
  userId = 'default-user',
  policy: ConflictPolicy,
): ConflictPolicy {
  const db = getDb();
  db.prepare('UPDATE users SET sync_conflict_policy = ? WHERE id = ?').run(policy, userId);
  return policy;
}

export function saveProviderConnection(
  userId: string,
  provider: ProviderId,
  data: {
    externalUserId: string;
    externalUsername: string;
    accessToken: string;
    refreshToken?: string | null;
    expiresInSeconds?: number;
    scopes?: string;
  },
): void {
  const db = getDb();
  const now = new Date().toISOString();
  const expiresAt = data.expiresInSeconds
    ? Date.now() + data.expiresInSeconds * 1000
    : null;

  db.prepare(
    `INSERT INTO provider_accounts (
      id, user_id, provider, external_user_id, external_username,
      access_token_enc, refresh_token_enc, expires_at, scopes, status, connected_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'connected', ?)
    ON CONFLICT(user_id, provider) DO UPDATE SET
      external_user_id = excluded.external_user_id,
      external_username = excluded.external_username,
      access_token_enc = excluded.access_token_enc,
      refresh_token_enc = COALESCE(excluded.refresh_token_enc, provider_accounts.refresh_token_enc),
      expires_at = excluded.expires_at,
      scopes = excluded.scopes,
      status = 'connected',
      connected_at = excluded.connected_at`,
  ).run(
    `acc-${provider}-${userId}`,
    userId,
    provider,
    data.externalUserId,
    data.externalUsername,
    encryptSecret(data.accessToken),
    encryptSecret(data.refreshToken ?? null),
    expiresAt,
    data.scopes ?? '',
    now,
  );
}

export function disconnectProvider(userId: string, provider: ProviderId): void {
  const db = getDb();
  db.prepare(
    `UPDATE provider_accounts
     SET access_token_enc = NULL, refresh_token_enc = NULL, expires_at = NULL, status = 'disconnected'
     WHERE user_id = ? AND provider = ?`,
  ).run(userId, provider);
}

export function getProviderConnections(userId = 'default-user'): ProviderConnectionView[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM provider_accounts WHERE user_id = ?')
    .all(userId) as Array<Record<string, unknown>>;
  const byProv = new Map(rows.map((r) => [String(r.provider), r]));

  const providers: Array<{
    id: ProviderId;
    displayName: string;
    authMethod: ProviderConnectionView['authMethod'];
    configured: boolean;
    supportsPublicRead: boolean;
    missingEnvVars: string[];
  }> = [
    {
      id: 'anilist',
      displayName: 'AniList',
      authMethod: 'oauth2',
      configured: Boolean(config.anilist.clientId && config.anilist.clientSecret),
      supportsPublicRead: true,
      missingEnvVars: [
        ...(!config.anilist.clientId ? ['ANILIST_CLIENT_ID'] : []),
        ...(!config.anilist.clientSecret ? ['ANILIST_CLIENT_SECRET'] : []),
      ],
    },
    {
      id: 'mal',
      displayName: 'MyAnimeList',
      authMethod: 'oauth2_pkce',
      configured: Boolean(config.mal.clientId),
      supportsPublicRead: Boolean(config.mal.clientId),
      missingEnvVars: !config.mal.clientId ? ['MAL_CLIENT_ID'] : [],
    },
    {
      id: 'kitsu',
      displayName: 'Kitsu',
      authMethod: 'oauth2_password',
      configured: true,
      supportsPublicRead: true,
      missingEnvVars: [],
    },
  ];

  return providers.map((p) => {
    const row = byProv.get(p.id);
    const connected = Boolean(row && row.status === 'connected' && row.access_token_enc);
    return {
      provider: p.id,
      displayName: p.displayName,
      connected,
      configured: p.configured,
      authMethod: p.authMethod,
      externalUserId: row?.external_user_id ? String(row.external_user_id) : null,
      externalUsername: row?.external_username ? String(row.external_username) : null,
      lastSyncAt: row?.last_sync_at ? String(row.last_sync_at) : null,
      status: connected ? 'Connected' : p.configured ? 'Not Connected' : 'Setup Credentials Required',
      supportsPublicRead: p.supportsPublicRead,
      supportsUserSync: true,
      missingEnvVars: p.missingEnvVars,
    };
  });
}

export async function getValidProviderToken(
  userId: string,
  provider: ProviderId,
): Promise<{ accessToken: string; externalUserId: string; externalUsername: string }> {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM provider_accounts WHERE user_id = ? AND provider = ?')
    .get(userId, provider) as Record<string, unknown> | undefined;

  if (!row || row.status !== 'connected' || !row.access_token_enc) {
    throw new Error(`${provider} account is not connected`);
  }

  let accessToken = decryptSecret(String(row.access_token_enc));
  if (!accessToken) {
    throw new Error(`Unable to decrypt ${provider} access token`);
  }

  const expiresAt = row.expires_at ? Number(row.expires_at) : null;
  const isExpiring = expiresAt !== null && Date.now() > expiresAt - 60_000;

  if (isExpiring) {
    const refreshTok = decryptSecret(row.refresh_token_enc as string | null);
    if (!refreshTok) {
      db.prepare('UPDATE provider_accounts SET status = ? WHERE id = ?').run('expired', String(row.id));
      throw new Error(`${provider} token expired and no refresh token is available. Please reconnect.`);
    }

    const refreshed =
      provider === 'mal'
        ? await refreshMalToken(refreshTok)
        : provider === 'kitsu'
          ? await refreshKitsuToken(refreshTok)
          : null;

    if (!refreshed) {
      db.prepare('UPDATE provider_accounts SET status = ? WHERE id = ?').run('expired', String(row.id));
      throw new Error(`${provider} token expired. Please reconnect via OAuth.`);
    }

    accessToken = refreshed.accessToken;
    db.prepare(
      `UPDATE provider_accounts
       SET access_token_enc = ?, refresh_token_enc = ?, expires_at = ?, status = 'connected'
       WHERE id = ?`,
    ).run(
      encryptSecret(refreshed.accessToken),
      encryptSecret(refreshed.refreshToken),
      Date.now() + refreshed.expiresIn * 1000,
      String(row.id),
    );
  }

  return {
    accessToken,
    externalUserId: String(row.external_user_id ?? ''),
    externalUsername: String(row.external_username ?? ''),
  };
}

function entriesDiffer(
  local: { status: UnifiedWatchStatus; watchedEpisodes: number; personalRating: number | null },
  remote: { status: UnifiedWatchStatus; watchedEpisodes: number; personalRating: number | null },
): boolean {
  if (local.status !== remote.status) return true;
  if (local.watchedEpisodes !== remote.watchedEpisodes) return true;
  if ((local.personalRating ?? null) !== (remote.personalRating ?? null)) return true;
  return false;
}

export async function importFromProvider(
  userId: string,
  provider: ProviderId,
  policyOverride?: ConflictPolicy,
): Promise<{
  imported: number;
  updated: number;
  conflicts: number;
  skipped: number;
}> {
  const db = getDb();
  const policy = policyOverride ?? getSyncConflictPolicy(userId);
  const { accessToken, externalUserId } = await getValidProviderToken(userId, provider);

  let remoteEntries: ProviderAnimeListEntry[] = [];
  if (provider === 'anilist') {
    remoteEntries = await fetchAniListUserList(accessToken, Number(externalUserId));
  } else if (provider === 'mal') {
    remoteEntries = await fetchMalUserAnimeList(accessToken);
  } else if (provider === 'kitsu') {
    remoteEntries = await fetchKitsuUserLibrary(accessToken, externalUserId);
  }

  let imported = 0;
  let updated = 0;
  let conflicts = 0;
  let skipped = 0;

  for (const remote of remoteEntries) {
    const resolvedIds = await resolveCrossProviderIds({
      anilistId: remote.anilistId,
      malId: remote.malId,
      kitsuId: remote.kitsuId,
      title: remote.title,
      romajiTitle: remote.romajiTitle,
    });

    let localAnimeId = findLocalAnimeByExternalIds(resolvedIds);
    if (!localAnimeId) {
      if (resolvedIds.matchedAnime) {
        saveCanonicalAnime(resolvedIds.matchedAnime);
        localAnimeId = resolvedIds.matchedAnime.id;
      } else if (resolvedIds.anilist) {
        const fetched = await getCanonicalAnimeDetails(`al-${resolvedIds.anilist}`, {
          enrichArtwork: false,
        });
        if (fetched) localAnimeId = fetched.id;
      } else if (resolvedIds.kitsu) {
        const fetched = await getCanonicalAnimeDetails(`kt-${resolvedIds.kitsu}`, {
          enrichArtwork: false,
        });
        if (fetched) localAnimeId = fetched.id;
      } else if (resolvedIds.mal) {
        const fetched = await getCanonicalAnimeDetails(`mal-${resolvedIds.mal}`, {
          enrichArtwork: false,
        });
        if (fetched) localAnimeId = fetched.id;
      }
    }

    if (!localAnimeId) {
      skipped++;
      continue;
    }

    const existingLib = db
      .prepare('SELECT * FROM library_entries WHERE user_id = ? AND anime_id = ?')
      .get(userId, localAnimeId) as Record<string, unknown> | undefined;

    if (!existingLib) {
      await upsertLibraryEntry(userId, {
        animeId: localAnimeId,
        status: remote.status,
        watchedEpisodes: remote.watchedEpisodes,
        personalRating: remote.personalRating,
        isFavourite: remote.isFavourite,
        startDate: remote.startDate,
        finishDate: remote.finishDate,
        notes: remote.notes,
        anilistEntryId: provider === 'anilist' && remote.externalEntryId ? Number(remote.externalEntryId) : undefined,
        kitsuEntryId: provider === 'kitsu' ? remote.externalEntryId : undefined,
      });
      db.prepare('UPDATE library_entries SET last_synced_at = ? WHERE user_id = ? AND anime_id = ?').run(
        new Date().toISOString(),
        userId,
        localAnimeId,
      );
      imported++;
      continue;
    }

    const localSnapshot = {
      status: existingLib.status as UnifiedWatchStatus,
      watchedEpisodes: Number(existingLib.watched_episodes ?? 0),
      personalRating:
        existingLib.personal_rating !== null && existingLib.personal_rating !== undefined
          ? Number(existingLib.personal_rating)
          : null,
      updatedAt: String(existingLib.updated_at),
    };
    const remoteSnapshot = {
      status: remote.status,
      watchedEpisodes: remote.watchedEpisodes,
      personalRating: remote.personalRating,
      updatedAt: remote.updatedAt ?? null,
    };

    if (!entriesDiffer(localSnapshot, remoteSnapshot)) {
      db.prepare('UPDATE library_entries SET last_synced_at = ? WHERE id = ?').run(
        new Date().toISOString(),
        String(existingLib.id),
      );
      skipped++;
      continue;
    }

    const lastSyncedMs = existingLib.last_synced_at ? Date.parse(String(existingLib.last_synced_at)) : 0;
    const localModifiedSinceSync = Date.parse(localSnapshot.updatedAt) > lastSyncedMs;

    if (policy === 'prefer_local' || (policy === 'ask' && localModifiedSinceSync)) {
      if (policy === 'ask') {
        const existingPending = db
          .prepare(
            `SELECT id FROM sync_conflicts
             WHERE user_id = ? AND anime_id = ? AND provider = ? AND resolution_status = 'pending'`,
          )
          .get(userId, localAnimeId, provider) as { id: string } | undefined;

        if (!existingPending) {
          db.prepare(
            `INSERT INTO sync_conflicts (
              id, user_id, anime_id, provider, local_snapshot_json, remote_snapshot_json, resolution_status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
          ).run(
            `conf-${crypto.randomUUID()}`,
            userId,
            localAnimeId,
            provider,
            JSON.stringify(localSnapshot),
            JSON.stringify(remoteSnapshot),
            new Date().toISOString(),
          );
          conflicts++;
        }
      } else {
        skipped++;
      }
      continue;
    }

    // prefer_remote or local unmodified since last sync -> safe update
    await upsertLibraryEntry(userId, {
      animeId: localAnimeId,
      status: remote.status,
      watchedEpisodes: remote.watchedEpisodes,
      personalRating: remote.personalRating,
      isFavourite: remote.isFavourite,
      startDate: remote.startDate ?? undefined,
      finishDate: remote.finishDate ?? undefined,
      notes: remote.notes ?? undefined,
      anilistEntryId: provider === 'anilist' && remote.externalEntryId ? Number(remote.externalEntryId) : undefined,
      kitsuEntryId: provider === 'kitsu' ? remote.externalEntryId : undefined,
    });
    db.prepare('UPDATE library_entries SET last_synced_at = ? WHERE user_id = ? AND anime_id = ?').run(
      new Date().toISOString(),
      userId,
      localAnimeId,
    );
    updated++;
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE provider_accounts SET last_sync_at = ? WHERE user_id = ? AND provider = ?').run(
    now,
    userId,
    provider,
  );
  db.prepare(
    `INSERT INTO sync_history (id, user_id, provider, direction, imported_count, exported_count, conflicts_count, status, details_json, created_at)
     VALUES (?, ?, ?, 'import', ?, 0, ?, 'ok', ?, ?)`,
  ).run(
    `sync-${crypto.randomUUID()}`,
    userId,
    provider,
    imported + updated,
    conflicts,
    JSON.stringify({ imported, updated, conflicts, skipped }),
    now,
  );

  return { imported, updated, conflicts, skipped };
}

export async function exportToProvider(
  userId: string,
  provider: ProviderId,
): Promise<{ exported: number; skipped: number; failed: number }> {
  const db = getDb();
  const { accessToken, externalUserId } = await getValidProviderToken(userId, provider);
  const library = getUserLibrary(userId);

  let exported = 0;
  let skipped = 0;
  let failed = 0;

  for (const item of library) {
    try {
      let extIds = { ...item.anime.externalIds };
      if (
        (provider === 'anilist' && !extIds.anilist) ||
        (provider === 'mal' && !extIds.mal) ||
        (provider === 'kitsu' && !extIds.kitsu)
      ) {
        const resolved = await resolveCrossProviderIds({
          anilistId: extIds.anilist,
          malId: extIds.mal,
          kitsuId: extIds.kitsu,
          title: item.anime.title,
          romajiTitle: item.anime.romajiTitle,
        });
        extIds = { ...extIds, ...resolved };
        db.prepare(
          `UPDATE anime_catalog SET
            anilist_id = COALESCE(anilist_id, ?),
            mal_id = COALESCE(mal_id, ?),
            kitsu_id = COALESCE(kitsu_id, ?)
           WHERE id = ?`,
        ).run(extIds.anilist ?? null, extIds.mal ?? null, extIds.kitsu ?? null, item.animeId);
      }

      if (provider === 'anilist') {
        if (!extIds.anilist) {
          skipped++;
          continue;
        }
        const saved = await saveAniListEntry(accessToken, {
          mediaId: extIds.anilist,
          status: item.status,
          progress: item.watchedEpisodes,
          score: item.personalRating,
          notes: item.notes,
          startDate: item.startDate,
          finishDate: item.finishDate,
        });
        if (item.isFavourite) {
          await toggleAniListFavourite(accessToken, extIds.anilist).catch(() => {});
        }
        db.prepare('UPDATE library_entries SET anilist_entry_id = ?, last_synced_at = ? WHERE id = ?').run(
          saved.entryId,
          new Date().toISOString(),
          item.id,
        );
        exported++;
      } else if (provider === 'mal') {
        if (!extIds.mal) {
          skipped++;
          continue;
        }
        await updateMalListStatus(accessToken, extIds.mal, {
          status: item.status,
          watchedEpisodes: item.watchedEpisodes,
          score: item.personalRating,
          notes: item.notes,
          startDate: item.startDate,
          finishDate: item.finishDate,
        });
        db.prepare('UPDATE library_entries SET last_synced_at = ? WHERE id = ?').run(
          new Date().toISOString(),
          item.id,
        );
        exported++;
      } else if (provider === 'kitsu') {
        if (!extIds.kitsu) {
          skipped++;
          continue;
        }
        const saved = await saveKitsuLibraryEntry(accessToken, {
          kitsuUserId: externalUserId,
          kitsuAnimeId: extIds.kitsu,
          existingEntryId: item.kitsuEntryId,
          status: item.status,
          progress: item.watchedEpisodes,
          rating: item.personalRating,
          notes: item.notes,
        });
        db.prepare('UPDATE library_entries SET kitsu_entry_id = ?, last_synced_at = ? WHERE id = ?').run(
          saved.entryId,
          new Date().toISOString(),
          item.id,
        );
        exported++;
      }
    } catch {
      failed++;
    }
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE provider_accounts SET last_sync_at = ? WHERE user_id = ? AND provider = ?').run(
    now,
    userId,
    provider,
  );
  db.prepare(
    `INSERT INTO sync_history (id, user_id, provider, direction, imported_count, exported_count, conflicts_count, status, details_json, created_at)
     VALUES (?, ?, ?, 'export', 0, ?, 0, 'ok', ?, ?)`,
  ).run(
    `sync-${crypto.randomUUID()}`,
    userId,
    provider,
    exported,
    JSON.stringify({ exported, skipped, failed }),
    now,
  );

  return { exported, skipped, failed };
}

export async function syncProviderBidirectional(
  userId: string,
  provider: ProviderId,
  policyOverride?: ConflictPolicy,
): Promise<{
  provider: ProviderId;
  imported: number;
  updated: number;
  exported: number;
  conflicts: number;
}> {
  const imp = await importFromProvider(userId, provider, policyOverride);
  const exp = await exportToProvider(userId, provider);
  return {
    provider,
    imported: imp.imported,
    updated: imp.updated,
    exported: exp.exported,
    conflicts: imp.conflicts,
  };
}

export function getPendingConflicts(userId = 'default-user'): SyncConflict[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT sc.*, ac.title_english, aa.url AS artwork_url
       FROM sync_conflicts sc
       JOIN anime_catalog ac ON ac.id = sc.anime_id
       LEFT JOIN artwork_assets aa ON aa.anime_id = sc.anime_id AND aa.kind = 'poster' AND aa.is_valid = 1
       WHERE sc.user_id = ? AND sc.resolution_status = 'pending'
       GROUP BY sc.id
       ORDER BY sc.created_at DESC`,
    )
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    animeId: String(r.anime_id),
    animeTitle: String(r.title_english),
    artwork: String(r.artwork_url || '/art/azure.jpg'),
    provider: r.provider as ProviderId,
    localSnapshot: JSON.parse(String(r.local_snapshot_json)),
    remoteSnapshot: JSON.parse(String(r.remote_snapshot_json)),
    resolutionStatus: r.resolution_status as SyncConflict['resolutionStatus'],
    createdAt: String(r.created_at),
  }));
}

export async function resolveConflict(
  userId: string,
  conflictId: string,
  choice: 'keep_local' | 'keep_remote' | 'merge',
): Promise<SyncConflict> {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM sync_conflicts WHERE id = ? AND user_id = ?')
    .get(conflictId, userId) as Record<string, unknown> | undefined;
  if (!row) throw new Error('Conflict not found');

  const localSnap = JSON.parse(String(row.local_snapshot_json)) as SyncConflict['localSnapshot'];
  const remoteSnap = JSON.parse(String(row.remote_snapshot_json)) as SyncConflict['remoteSnapshot'];
  const animeId = String(row.anime_id);

  let resolutionStatus: SyncConflict['resolutionStatus'] = 'resolved_local';
  if (choice === 'keep_remote') {
    await upsertLibraryEntry(userId, {
      animeId,
      status: remoteSnap.status,
      watchedEpisodes: remoteSnap.watchedEpisodes,
      personalRating: remoteSnap.personalRating,
    });
    resolutionStatus = 'resolved_remote';
  } else if (choice === 'merge') {
    const mergedWatched = Math.max(localSnap.watchedEpisodes, remoteSnap.watchedEpisodes);
    const mergedRating = localSnap.personalRating ?? remoteSnap.personalRating;
    const mergedStatus =
      localSnap.status === 'Completed' || remoteSnap.status === 'Completed'
        ? 'Completed'
        : localSnap.status;
    await upsertLibraryEntry(userId, {
      animeId,
      status: mergedStatus,
      watchedEpisodes: mergedWatched,
      personalRating: mergedRating,
    });
    resolutionStatus = 'merged';
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE sync_conflicts SET resolution_status = ?, resolved_at = ? WHERE id = ?`,
  ).run(resolutionStatus, now, conflictId);
  db.prepare(
    `UPDATE library_entries SET last_synced_at = ? WHERE user_id = ? AND anime_id = ?`,
  ).run(now, userId, animeId);

  return {
    id: conflictId,
    animeId,
    animeTitle: '',
    artwork: '',
    provider: row.provider as ProviderId,
    localSnapshot: localSnap,
    remoteSnapshot: remoteSnap,
    resolutionStatus,
    createdAt: String(row.created_at),
  };
}

export function getSyncHistory(userId = 'default-user', limit = 20): Array<Record<string, unknown>> {
  const db = getDb();
  return db
    .prepare('SELECT * FROM sync_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(userId, limit) as Array<Record<string, unknown>>;
}
