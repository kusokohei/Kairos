export type WatchStatus =
  | 'Watching'
  | 'Completed'
  | 'Planning to Watch'
  | 'On Hold'
  | 'Dropped';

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
  thumbnail?: string | null;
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

export interface ArtworkCandidate {
  provider: 'anilist' | 'mal' | 'kitsu' | 'tmdb';
  kind: 'poster' | 'cover' | 'banner' | 'alternative';
  url: string;
  width?: number | null;
  height?: number | null;
  dominantColor?: string | null;
}

export interface AnimeRelation {
  id: string;
  relationType: string;
  title: string;
  format?: string;
  poster?: string;
}

export interface AnimeEntry {
  id: string;
  externalIds?: {
    anilist?: number;
    mal?: number;
    kitsu?: number;
    tmdb?: number;
  };
  title: string;
  romajiTitle?: string;
  nativeTitle: string;
  studio: string;
  artwork: string;
  largeCover?: string;
  bannerImage?: string | null;
  artworkProvider?: string;
  alternativeArtworks?: ArtworkCandidate[];
  atmosphereKey: 'crimson' | 'azure' | 'verdant' | 'amber';
  dominantColor?: string | null;
  score: number;
  popularityRank: number;
  ratedRank: number;
  seasonalRank: number;
  popularityLabel: string;
  season: string;
  seasonYear?: number | null;
  format: string;
  airingStatus: string;
  duration: string;
  source: string;
  totalEpisodes: number;
  watchedEpisodes: number;
  status: WatchStatus;
  inLibrary?: boolean;
  personalRating?: number | null;
  isFavourite?: boolean;
  startDate?: string | null;
  finishDate?: string | null;
  notes?: string;
  customLists: string[];
  genres: string[];
  synopsis: string;
  nextAiring?: string;
  episodes: EpisodeItem[];
  cast: CastMember[];
  relations?: AnimeRelation[];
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

export interface ProviderConnectionView {
  provider: 'anilist' | 'mal' | 'kitsu';
  displayName: string;
  connected: boolean;
  configured: boolean;
  authMethod: 'oauth2' | 'oauth2_pkce' | 'oauth2_password';
  externalUserId: string | null;
  externalUsername: string | null;
  lastSyncAt: string | null;
  status: string;
  supportsPublicRead: boolean;
  supportsUserSync: boolean;
  missingEnvVars: string[];
}

export interface SyncConflict {
  id: string;
  animeId: string;
  animeTitle: string;
  artwork: string;
  provider: 'anilist' | 'mal' | 'kitsu';
  localSnapshot: {
    status: WatchStatus;
    watchedEpisodes: number;
    personalRating: number | null;
    updatedAt: string;
  };
  remoteSnapshot: {
    status: WatchStatus;
    watchedEpisodes: number;
    personalRating: number | null;
    updatedAt: string | null;
  };
  resolutionStatus: 'pending' | 'resolved_local' | 'resolved_remote' | 'merged';
  createdAt: string;
}

export type ConflictPolicy = 'ask' | 'prefer_local' | 'prefer_remote';
