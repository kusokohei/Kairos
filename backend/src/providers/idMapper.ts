import { getDb } from '../db/database.js';
import type { CanonicalAnime, ExternalIds } from '../types/domain.js';
import { getAniListAnimeByMalId, searchAniListAnime } from './anilist.js';
import { findKitsuMappingsByExternal } from './kitsu.js';

export function normalizeTitleForMatch(title: string): string {
  return title
    .toLowerCase()
    .replace(/[:\-–—!?.',"]/g, ' ')
    .replace(/\b(tv|the animation|season \d+|part \d+)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findLocalAnimeByExternalIds(ids: ExternalIds): string | null {
  const db = getDb();
  if (ids.anilist) {
    const r = db.prepare('SELECT id FROM anime_catalog WHERE anilist_id = ?').get(ids.anilist) as
      | { id: string }
      | undefined;
    if (r) return r.id;
  }
  if (ids.mal) {
    const r = db.prepare('SELECT id FROM anime_catalog WHERE mal_id = ?').get(ids.mal) as
      | { id: string }
      | undefined;
    if (r) return r.id;
  }
  if (ids.kitsu) {
    const r = db.prepare('SELECT id FROM anime_catalog WHERE kitsu_id = ?').get(ids.kitsu) as
      | { id: string }
      | undefined;
    if (r) return r.id;
  }
  return null;
}

export function deduplicateAnimeList(items: CanonicalAnime[]): CanonicalAnime[] {
  const seenAnilist = new Set<number>();
  const seenMal = new Set<number>();
  const seenKitsu = new Set<number>();
  const seenTitles = new Set<string>();
  const out: CanonicalAnime[] = [];

  for (const item of items) {
    const al = item.externalIds.anilist;
    const mal = item.externalIds.mal;
    const kt = item.externalIds.kitsu;
    const normTitle = `${normalizeTitleForMatch(item.title)}|${item.seasonYear ?? ''}`;

    if (al && seenAnilist.has(al)) continue;
    if (mal && seenMal.has(mal)) continue;
    if (kt && seenKitsu.has(kt)) continue;
    if (seenTitles.has(normTitle) && normTitle.length > 3) continue;

    if (al) seenAnilist.add(al);
    if (mal) seenMal.add(mal);
    if (kt) seenKitsu.add(kt);
    seenTitles.add(normTitle);
    out.push(item);
  }
  return out;
}

/**
 * Resolves cross-provider external IDs (AniList <-> MAL <-> Kitsu) for any anime entry.
 */
export async function resolveCrossProviderIds(anime: {
  anilistId?: number;
  malId?: number;
  kitsuId?: number;
  title?: string;
  romajiTitle?: string;
}): Promise<ExternalIds & { matchedAnime?: CanonicalAnime }> {
  const ids: ExternalIds = {
    anilist: anime.anilistId,
    mal: anime.malId,
    kitsu: anime.kitsuId,
  };
  let matchedAnime: CanonicalAnime | undefined;

  // 1. If we have MAL ID but no AniList ID, look up directly on AniList
  if (!ids.anilist && ids.mal) {
    const al = await getAniListAnimeByMalId(ids.mal);
    if (al) {
      ids.anilist = al.externalIds.anilist;
      matchedAnime = al;
    }
  }

  // 2. If we have Kitsu ID but missing AniList/MAL, or have AniList/MAL and want Kitsu ID
  if (!ids.kitsu && ids.anilist) {
    const kt = await findKitsuMappingsByExternal('anilist/anime', ids.anilist);
    if (kt.kitsuId) ids.kitsu = kt.kitsuId;
  } else if (!ids.kitsu && ids.mal) {
    const kt = await findKitsuMappingsByExternal('myanimelist/anime', ids.mal);
    if (kt.kitsuId) ids.kitsu = kt.kitsuId;
  }

  // 3. Fallback title search on AniList if still missing anilistId
  if (!ids.anilist && (anime.title || anime.romajiTitle)) {
    const query = anime.romajiTitle || anime.title || '';
    const candidates = await searchAniListAnime({ query, perPage: 5 });
    const targetNorm = normalizeTitleForMatch(query);
    const best =
      candidates.find(
        (c) =>
          normalizeTitleForMatch(c.title) === targetNorm ||
          normalizeTitleForMatch(c.romajiTitle) === targetNorm,
      ) ?? candidates[0];
    if (best) {
      ids.anilist = best.externalIds.anilist;
      ids.mal = ids.mal ?? best.externalIds.mal;
      matchedAnime = matchedAnime ?? best;
    }
  }

  return { ...ids, matchedAnime };
}
