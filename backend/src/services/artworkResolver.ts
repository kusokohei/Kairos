import { getDb } from '../db/database.js';
import { findKitsuMappingsByExternal } from '../providers/kitsu.js';
import { getMalAnimeDetails } from '../providers/mal.js';
import { findTmdbAnimeArtwork } from '../providers/tmdb.js';
import type { ArtworkCandidate, CanonicalAnime, ResolvedArtwork } from '../types/domain.js';

export const ALLOWED_ARTWORK_HOSTS = new Set([
  's4.anilist.co',
  'img.anili.st',
  'cdn.myanimelist.net',
  'media.kitsu.app',
  'media.kitsu.io',
  'image.tmdb.org',
]);

export function isAllowedArtworkUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return ALLOWED_ARTWORK_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  return null;
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = buf[i + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return {
        height: buf.readUInt16BE(i + 5),
        width: buf.readUInt16BE(i + 7),
      };
    }
    if (marker === 0xd9 || marker === 0xda) break;
    const len = buf.readUInt16BE(i + 2);
    if (len < 2) break;
    i += 2 + len;
  }
  return null;
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    return null;
  }
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X' && buf.length >= 30) {
    const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width: w, height: h };
  }
  if (chunk === 'VP8 ' && buf.length >= 30) {
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === 'VP8L' && buf.length >= 25) {
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    const bits = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    };
  }
  return null;
}

export function extractImageDimensionsFromBuffer(
  buf: Buffer,
): { width: number; height: number } | null {
  return parsePngDimensions(buf) || parseJpegDimensions(buf) || parseWebpDimensions(buf);
}

export async function probeImageMetadata(
  url: string,
): Promise<{ isValid: boolean; width: number | null; height: number | null }> {
  if (!isAllowedArtworkUrl(url)) {
    return { isValid: false, width: null, height: null };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      headers: { Range: 'bytes=0-32767' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { isValid: false, width: null, height: null };
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      return { isValid: false, width: null, height: null };
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const dims = extractImageDimensionsFromBuffer(buf);
    return {
      isValid: true,
      width: dims?.width ?? null,
      height: dims?.height ?? null,
    };
  } catch {
    return { isValid: false, width: null, height: null };
  }
}

export function scoreArtworkCandidate(c: ArtworkCandidate): number {
  let score = 0;
  const w = c.width ?? 0;
  const h = c.height ?? 0;

  if (c.isValid === false) return -1000;

  if (c.provider === 'anilist') score += 35;
  else if (c.provider === 'kitsu') score += 30;
  else if (c.provider === 'tmdb') score += 28;
  else if (c.provider === 'mal') score += 22;

  if (c.url.includes('extraLarge') || c.url.includes('/original')) score += 20;
  if (c.url.includes('/large')) score += 10;

  if (w > 0 && h > 0) {
    if (c.kind === 'banner') {
      const ratio = w / h;
      if (ratio >= 1.5) score += 40;
      else if (ratio < 1.1) score -= 50; // Prevent vertical posters becoming stretched banners
      if (w >= 1280) score += 25;
    } else {
      const pixels = w * h;
      if (pixels >= 400_000) score += 25;
      else if (pixels < 60_000) score -= 30;
    }
  }
  return score;
}

export async function resolveAnimeArtwork(
  anime: CanonicalAnime,
  opts: { probeDimensions?: boolean } = {},
): Promise<ResolvedArtwork> {
  const db = getDb();

  // Check cached artwork in DB (fresh within 24h)
  const existingRows = db
    .prepare(
      `SELECT provider, kind, url, width, height, is_valid, priority_score, dominant_color, checked_at
       FROM artwork_assets WHERE anime_id = ? ORDER BY priority_score DESC`,
    )
    .all(anime.id) as Array<{
    provider: 'anilist' | 'mal' | 'kitsu' | 'tmdb';
    kind: 'poster' | 'cover' | 'banner' | 'alternative';
    url: string;
    width: number | null;
    height: number | null;
    is_valid: number;
    priority_score: number;
    dominant_color: string | null;
    checked_at: string;
  }>;

  if (existingRows.length > 0 && !opts.probeDimensions) {
    const valid = existingRows.filter((r) => r.is_valid === 1);
    const posterRow =
      valid.find((r) => r.kind === 'poster') ??
      valid.find((r) => r.kind === 'cover') ??
      valid[0];
    const coverRow = valid.find((r) => r.kind === 'cover') ?? posterRow;
    const bannerRow = valid.find((r) => r.kind === 'banner') ?? null;
    if (posterRow) {
      return {
        poster: posterRow.url,
        largeCover: coverRow?.url ?? posterRow.url,
        banner: bannerRow?.url ?? anime.bannerImage ?? null,
        provider: posterRow.provider,
        dominantColor: posterRow.dominant_color ?? anime.dominantColor ?? null,
        alternatives: valid.map((r) => ({
          provider: r.provider,
          kind: r.kind,
          url: r.url,
          width: r.width,
          height: r.height,
          isValid: r.is_valid === 1,
          priorityScore: r.priority_score,
          dominantColor: r.dominant_color,
        })),
      };
    }
  }

  // Gather candidates from existing anime + Kitsu mappings + MAL + TMDB
  const rawCandidates: ArtworkCandidate[] = [...anime.alternativeArtworks];
  if (anime.artwork && anime.artwork.startsWith('http')) {
    rawCandidates.push({
      provider: (anime.artworkProvider as ArtworkCandidate['provider']) || 'anilist',
      kind: 'poster',
      url: anime.artwork,
      dominantColor: anime.dominantColor ?? null,
    });
  }
  if (anime.bannerImage && anime.bannerImage.startsWith('http')) {
    rawCandidates.push({
      provider: (anime.artworkProvider as ArtworkCandidate['provider']) || 'anilist',
      kind: 'banner',
      url: anime.bannerImage,
    });
  }

  // Cross-provider enrichment
  const enrichmentPromises: Array<Promise<void>> = [];

  if (anime.externalIds.anilist) {
    enrichmentPromises.push(
      findKitsuMappingsByExternal('anilist/anime', anime.externalIds.anilist).then((kt) => {
        rawCandidates.push(...kt.artwork);
      }),
    );
  }
  if (anime.externalIds.mal) {
    enrichmentPromises.push(
      getMalAnimeDetails(anime.externalIds.mal)
        .then((mal) => {
          if (mal) rawCandidates.push(...mal.alternativeArtworks);
        })
        .catch(() => {}),
    );
  }
  enrichmentPromises.push(
    findTmdbAnimeArtwork(anime.title, anime.seasonYear).then((tm) => {
      rawCandidates.push(...tm.candidates);
    }),
  );

  await Promise.allSettled(enrichmentPromises);

  // Deduplicate URLs
  const dedupMap = new Map<string, ArtworkCandidate>();
  for (const c of rawCandidates) {
    if (!c.url || !c.url.startsWith('http')) continue;
    if (!dedupMap.has(c.url)) {
      dedupMap.set(c.url, c);
    }
  }

  const candidates = [...dedupMap.values()];
  if (opts.probeDimensions) {
    await Promise.all(
      candidates.slice(0, 8).map(async (c) => {
        const meta = await probeImageMetadata(c.url);
        c.isValid = meta.isValid;
        c.width = meta.width;
        c.height = meta.height;
      }),
    );
  } else {
    for (const c of candidates) {
      c.isValid = true;
    }
  }

  for (const c of candidates) {
    c.priorityScore = scoreArtworkCandidate(c);
  }

  candidates.sort((a, b) => (b.priorityScore ?? 0) - (a.priorityScore ?? 0));

  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO artwork_assets (anime_id, provider, kind, url, width, height, is_valid, priority_score, dominant_color, checked_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(anime_id, url) DO UPDATE SET
       width = COALESCE(excluded.width, artwork_assets.width),
       height = COALESCE(excluded.height, artwork_assets.height),
       is_valid = excluded.is_valid,
       priority_score = excluded.priority_score,
       checked_at = excluded.checked_at`,
  );

  for (const c of candidates) {
    upsert.run(
      anime.id,
      c.provider,
      c.kind,
      c.url,
      c.width ?? null,
      c.height ?? null,
      c.isValid === false ? 0 : 1,
      c.priorityScore ?? 0,
      c.dominantColor ?? null,
      now,
    );
  }

  const valid = candidates.filter((c) => c.isValid !== false);
  const bestPoster =
    valid.find((c) => c.kind === 'poster') ??
    valid.find((c) => c.kind === 'cover') ??
    valid[0];
  const bestCover = valid.find((c) => c.kind === 'cover') ?? bestPoster;
  const bestBanner = valid.find((c) => c.kind === 'banner') ?? null;

  return {
    poster: bestPoster?.url || anime.artwork,
    largeCover: bestCover?.url || bestPoster?.url || anime.largeCover,
    banner: bestBanner?.url ?? anime.bannerImage ?? null,
    provider: bestPoster?.provider || anime.artworkProvider,
    dominantColor: bestPoster?.dominantColor ?? anime.dominantColor ?? null,
    alternatives: valid,
  };
}
