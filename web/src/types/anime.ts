export type WatchStatus = 'Watching' | 'Plan to Watch' | 'Completed';

export type TabRoute =
  | 'home'
  | 'discover'
  | 'search'
  | 'library'
  | 'collections'
  | 'stats'
  | 'profile'
  | 'settings';

export type DetailTab = 'info' | 'episodes' | 'watch' | 'comments';

export interface EpisodeItem {
  number: number;
  title: string;
  duration: string;
  aired: string;
  synopsis: string;
}

export interface CastMember {
  name: string;
  role: string;
  character: string;
}

export interface CommentItem {
  id: string;
  author: string;
  timestamp: string;
  text: string;
  likes: number;
}

export interface AnimeEntry {
  id: string;
  title: string;
  nativeTitle: string;
  studio: string;
  artwork: string;
  atmosphereKey: 'crimson' | 'azure' | 'verdant' | 'amber';
  score: number;
  popularityRank: number;
  ratedRank: number;
  seasonalRank: number;
  popularityLabel: string;
  season: string;
  format: 'TV' | 'Movie' | 'OVA';
  airingStatus: 'Airing' | 'Finished';
  duration: string;
  source: string;
  totalEpisodes: number;
  watchedEpisodes: number;
  status: WatchStatus;
  customLists: string[];
  genres: string[];
  synopsis: string;
  nextAiring?: string;
  episodes: EpisodeItem[];
  cast: CastMember[];
  comments: CommentItem[];
}

export interface PaletteSwatch {
  hex: string;
  ratio: number;
  label: string;
}

export interface ExtractedAtmosphere {
  ambientBg: string;
  ambientSurface: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  glowRgb: string;
  swatches: PaletteSwatch[];
  source: 'pixel-canvas' | 'fallback';
}

export interface WatchHistoryItem {
  id: string;
  animeId: string;
  animeTitle: string;
  artwork: string;
  timestamp: string;
  action: string;
  detail: string;
}

export interface NotificationItem {
  id: string;
  animeId: string;
  title: string;
  subtitle: string;
  artwork: string;
  unread: boolean;
  category: 'Episodes' | 'Tracker Sync';
}

export interface AppSettings {
  theme: 'dark' | 'light';
  dynamicAura: boolean;
  blurLevel: 'subtle' | 'standard' | 'expressive';
  expressiveMotion: boolean;
  autoSync: boolean;
  titleLanguage: 'English' | 'Romaji';
}
