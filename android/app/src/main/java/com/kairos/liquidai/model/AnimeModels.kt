package com.kairos.liquidai.model

import androidx.annotation.DrawableRes

enum class WatchStatus(val label: String) {
    WATCHING("Watching"),
    PLAN_TO_WATCH("Plan to Watch"),
    COMPLETED("Completed"),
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
)

data class NotificationItem(
    val id: String,
    val animeId: String,
    val title: String,
    val subtitle: String,
    @DrawableRes val artworkRes: Int,
    val unread: Boolean,
)

data class AppSettings(
    val darkTheme: Boolean = true,
    val dynamicAura: Boolean = true,
    val glassBlurEnabled: Boolean = true,
    val expressiveMotion: Boolean = true,
)
