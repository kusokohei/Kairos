package com.kairos.liquidai.model

import androidx.annotation.DrawableRes

enum class WatchStatus(val label: String) {
    WATCHING("Watching"),
    COMPLETED("Completed"),
    PLAN_TO_WATCH("Planning to Watch"),
    ON_HOLD("On Hold"),
    DROPPED("Dropped"),
}

enum class AtmosphereKey {
    CRIMSON,
    AZURE,
    VERDANT,
    AMBER,
}

enum class NavTab(val label: String) {
    HOME("Home"),
    ANIME("Anime"),
    SEARCH("Search"),
    LIBRARY("Library"),
    STATS("Stats"),
}

enum class DetailTab(val label: String) {
    INFO("Info"),
    EPISODES("Episodes"),
    WATCH("Watch"),
    COMMENTS("Comments"),
}

data class EpisodeItem(
    val number: Int,
    val title: String,
    val duration: String,
    val synopsis: String,
)

data class CastMember(
    val name: String,
    val role: String,
    val character: String,
)

data class CommentItem(
    val id: String,
    val author: String,
    val timestamp: String,
    val text: String,
    val likes: Int,
)

data class AnimeEntry(
    val id: String,
    val title: String,
    val nativeTitle: String,
    val studio: String,
    @DrawableRes val artworkRes: Int,
    val artworkUrl: String? = null,
    val bannerUrl: String? = null,
    val artworkProvider: String = "anilist",
    val atmosphereKey: AtmosphereKey,
    val score: Double,
    val popularityRank: Int,
    val ratedRank: Int,
    val popularityLabel: String,
    val season: String,
    val format: String,
    val airingStatus: String,
    val duration: String,
    val source: String,
    val totalEpisodes: Int,
    val watchedEpisodes: Int,
    val status: WatchStatus,
    val inLibrary: Boolean = false,
    val personalRating: Double? = null,
    val isFavourite: Boolean = false,
    val notes: String = "",
    val customLists: List<String>,
    val genres: List<String>,
    val synopsis: String,
    val nextAiring: String? = null,
    val episodes: List<EpisodeItem>,
    val cast: List<CastMember>,
    val comments: List<CommentItem>,
)

data class WatchHistoryItem(
    val id: String,
    val animeId: String,
    val animeTitle: String,
    @DrawableRes val artworkRes: Int,
    val timestamp: String,
    val action: String,
    val detail: String,
    val artworkUrl: String? = null,
)

data class NotificationItem(
    val id: String,
    val animeId: String,
    val title: String,
    val subtitle: String,
    @DrawableRes val artworkRes: Int,
    val unread: Boolean,
    val artworkUrl: String? = null,
)

data class ProviderConnection(
    val provider: String,
    val displayName: String,
    val connected: Boolean,
    val configured: Boolean,
    val externalUsername: String?,
    val lastSyncAt: String?,
    val status: String,
)

data class SyncConflict(
    val id: String,
    val animeId: String,
    val animeTitle: String,
    val provider: String,
    val localStatus: String,
    val localEpisodes: Int,
    val remoteStatus: String,
    val remoteEpisodes: Int,
)

data class AppSettings(
    val darkTheme: Boolean = true,
    val dynamicAura: Boolean = true,
    val glassBlurEnabled: Boolean = true,
    val expressiveMotion: Boolean = true,
    val autoSync: Boolean = true,
    val backendUrl: String = "http://10.0.2.2:8787",
)
