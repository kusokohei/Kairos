export type ProviderId = 'anilist' | 'mal' | 'kitsu';

export type UnifiedWatchStatus =
  | 'Watching'
  | 'Completed'
  | 'Planning to Watch'
  | 'On Hold'
  | 'Dropped';

export type AtmosphereKey = 'crimson' | 'azure' | 'verdant' | 'amber';

export interface ExternalIds {
  anilist?: number;
  mal?: number;
  kitsu?: number;
  tmdb?: number;
}

export interface ArtworkCandidate {
  provider: ProviderId | 'tmdb';
  kind: 'poster' | 'cover' | 'banner' | 'alternative';
  url: string;
  width?: number | null;
  height?: number | null;
  isValid?: boolean;
  priorityScore?: number;
  dominantColor?: string | null;
}

export interface ResolvedArtwork {
  poster: string;
  largeCover: string;
  banner: string | null;
  alternatives: ArtworkCandidate[];
  provider: string;
  dominantColor?: string | null;
}

export interface EpisodeSummary {
  number: number;
  title: string;
  duration: string;
  aired: string;
  synopsis: string;
  thumbnail?: string | null;
}

export interface CastSummary {
  name: string;
  role: string;
  character: string;
  image?: string | null;
}

export interface AnimeRelation {
  id: string;
  anilistId?: number;
  malId?: number;
  kitsuId?: number;
  relationType: string;
  title: string;
  format?: string;
  poster?: string;
}

export interface CanonicalAnime {
  id: string;
  externalIds: ExternalIds;
  title: string;
  romajiTitle: string;
  nativeTitle: string;
  studio: string;
  studios: string[];
  artwork: string;
  largeCover: string;
  bannerImage: string | null;
  artworkProvider: string;
  alternativeArtworks: ArtworkCandidate[];
  atmosphereKey: AtmosphereKey;
  dominantColor?: string | null;
  score: number;
  popularity: number;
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
  genres: string[];
  categories?: string[];
  synopsis: string;
  nextAiring?: string;
  nextAiringAt?: number | null;
  episodes: EpisodeSummary[];
  cast: CastSummary[];
  relations: AnimeRelation[];
}

export interface UserLibraryItem {
  id: string;
  userId: string;
  animeId: string;
  status: UnifiedWatchStatus;
  watchedEpisodes: number;
  totalEpisodes: number;
  personalRating: number | null;
  isFavourite: boolean;
  startDate: string | null;
  finishDate: string | null;
  notes: string;
  customLists: string[];
  anilistEntryId?: number | null;
  kitsuEntryId?: string | null;
  updatedAt: string;
  lastSyncedAt: string | null;
}

export interface ProviderConnectionView {
  provider: ProviderId;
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
  provider: ProviderId;
  localSnapshot: {
    status: UnifiedWatchStatus;
    watchedEpisodes: number;
    personalRating: number | null;
    updatedAt: string;
  };
  remoteSnapshot: {
    status: UnifiedWatchStatus;
    watchedEpisodes: number;
    personalRating: number | null;
    updatedAt: string | null;
  };
  resolutionStatus: 'pending' | 'resolved_local' | 'resolved_remote' | 'merged';
  createdAt: string;
}

export interface ProviderAnimeListEntry {
  provider: ProviderId;
  externalMediaId: string;
  externalEntryId?: string;
  title: string;
  romajiTitle?: string;
  malId?: number;
  anilistId?: number;
  kitsuId?: number;
  status: UnifiedWatchStatus;
  watchedEpisodes: number;
  totalEpisodes: number;
  personalRating: number | null;
  isFavourite?: boolean;
  startDate?: string | null;
  finishDate?: string | null;
  notes?: string;
  updatedAt?: string | null;
  posterUrl?: string | null;
}
