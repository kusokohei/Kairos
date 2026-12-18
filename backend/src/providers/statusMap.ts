import type { AtmosphereKey, UnifiedWatchStatus } from '../types/domain.js';

export const UNIFIED_STATUSES: UnifiedWatchStatus[] = [
  'Watching',
  'Completed',
  'Planning to Watch',
  'On Hold',
  'Dropped',
];

export function normalizeUnifiedStatus(raw: string | null | undefined): UnifiedWatchStatus {
  const s = (raw ?? '').trim().toLowerCase();
  if (s === 'watching' || s === 'current') return 'Watching';
  if (s === 'completed') return 'Completed';
  if (s === 'planning to watch' || s === 'plan to watch' || s === 'planning' || s === 'plan_to_watch' || s === 'planned') {
    return 'Planning to Watch';
  }
  if (s === 'on hold' || s === 'on_hold' || s === 'paused') return 'On Hold';
  if (s === 'dropped') return 'Dropped';
  return 'Planning to Watch';
}

export function toAniListStatus(status: UnifiedWatchStatus): string {
  switch (status) {
    case 'Watching':
      return 'CURRENT';
    case 'Completed':
      return 'COMPLETED';
    case 'Planning to Watch':
      return 'PLANNING';
    case 'On Hold':
      return 'PAUSED';
    case 'Dropped':
      return 'DROPPED';
  }
}

export function fromAniListStatus(status: string | null | undefined): UnifiedWatchStatus {
  switch ((status ?? '').toUpperCase()) {
    case 'CURRENT':
    case 'REPEATING':
      return 'Watching';
    case 'COMPLETED':
      return 'Completed';
    case 'PLANNING':
      return 'Planning to Watch';
    case 'PAUSED':
      return 'On Hold';
    case 'DROPPED':
      return 'Dropped';
    default:
      return 'Planning to Watch';
  }
}

export function toMalStatus(status: UnifiedWatchStatus): string {
  switch (status) {
    case 'Watching':
      return 'watching';
    case 'Completed':
      return 'completed';
    case 'Planning to Watch':
      return 'plan_to_watch';
    case 'On Hold':
      return 'on_hold';
    case 'Dropped':
      return 'dropped';
  }
}

export function fromMalStatus(status: string | null | undefined): UnifiedWatchStatus {
  switch ((status ?? '').toLowerCase()) {
    case 'watching':
      return 'Watching';
    case 'completed':
      return 'Completed';
    case 'plan_to_watch':
      return 'Planning to Watch';
    case 'on_hold':
      return 'On Hold';
    case 'dropped':
      return 'Dropped';
    default:
      return 'Planning to Watch';
  }
}

export function toKitsuStatus(status: UnifiedWatchStatus): string {
  switch (status) {
    case 'Watching':
      return 'current';
    case 'Completed':
      return 'completed';
    case 'Planning to Watch':
      return 'planned';
    case 'On Hold':
      return 'on_hold';
    case 'Dropped':
      return 'dropped';
  }
}

export function fromKitsuStatus(status: string | null | undefined): UnifiedWatchStatus {
  switch ((status ?? '').toLowerCase()) {
    case 'current':
      return 'Watching';
    case 'completed':
      return 'Completed';
    case 'planned':
      return 'Planning to Watch';
    case 'on_hold':
      return 'On Hold';
    case 'dropped':
      return 'Dropped';
    default:
      return 'Planning to Watch';
  }
}

export function inferAtmosphereKeyFromHex(hex: string | null | undefined, genres: string[] = []): AtmosphereKey {
  if (hex && /^#[0-9a-fA-F]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max !== min) {
      const d = max - min;
      let h = 0;
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      const deg = h * 60;
      if (deg < 35 || deg >= 315) return 'crimson';
      if (deg >= 35 && deg < 85) return 'amber';
      if (deg >= 85 && deg < 175) return 'verdant';
      return 'azure';
    }
  }
  const joined = genres.join(' ').toLowerCase();
  if (joined.includes('horror') || joined.includes('thriller') || joined.includes('dark') || joined.includes('action')) {
    return 'crimson';
  }
  if (joined.includes('fantasy') || joined.includes('adventure') || joined.includes('slice of life')) {
    return 'verdant';
  }
  if (joined.includes('comedy') || joined.includes('romance') || joined.includes('music')) {
    return 'amber';
  }
  return 'azure';
}

export function stripHtmlTags(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export function getCurrentAnimeSeason(): { season: 'WINTER' | 'SPRING' | 'SUMMER' | 'FALL'; year: number } {
  const now = new Date();
  const month = now.getUTCMonth() + 1;
  const year = now.getUTCFullYear();
  if (month <= 3) return { season: 'WINTER', year };
  if (month <= 6) return { season: 'SPRING', year };
  if (month <= 9) return { season: 'SUMMER', year };
  return { season: 'FALL', year };
}
