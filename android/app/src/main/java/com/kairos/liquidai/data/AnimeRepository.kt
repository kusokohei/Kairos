package com.kairos.liquidai.data

import android.content.Context
import com.kairos.liquidai.R
import com.kairos.liquidai.model.AnimeEntry
import com.kairos.liquidai.model.AppSettings
import com.kairos.liquidai.model.AtmosphereKey
import com.kairos.liquidai.model.CastMember
import com.kairos.liquidai.model.CommentItem
import com.kairos.liquidai.model.EpisodeItem
import com.kairos.liquidai.model.NotificationItem
import com.kairos.liquidai.model.WatchHistoryItem
import com.kairos.liquidai.model.WatchStatus

object AnimeRepository {
    private const val PREFS_NAME = "kairos_liquid_ai_prefs"

    private fun buildEpisodes(count: Int, prefix: String, duration: String): List<EpisodeItem> =
        (1..count).map { ep ->
            EpisodeItem(
                number = ep,
                title = "$prefix — Chapter ${ep.toString().padStart(2, '0')}",
                duration = duration,
                synopsis = "Episode $ep deepens the atmospheric conflict across luminous obsidian skies.",
            )
        }

    fun initialCatalog(): List<AnimeEntry> = listOf(
        AnimeEntry(
            id = "crimson-eclipse",
            title = "Crimson Eclipse",
            nativeTitle = "紅蓮の日食 · Guren no Nisshoku",
            studio = "UFOTABLE",
            artworkRes = R.drawable.crimson,
            atmosphereKey = AtmosphereKey.CRIMSON,
            score = 9.2,
            popularityRank = 12,
            ratedRank = 4,
            popularityLabel = "1.8M popularity",
            season = "FALL 2026",
            format = "TV",
            airingStatus = "Airing",
            duration = "24m",
            source = "Original",
            totalEpisodes = 24,
            watchedEpisodes = 18,
            status = WatchStatus.WATCHING,
            customLists = listOf("Priority", "Sakuga Essentials"),
            genres = listOf("Dark Fantasy", "Action", "Supernatural"),
            synopsis = "When an eclipse fractures the boundary between memory and steel, a lone sentinel must rewrite fate before the final bell tolls across the obsidian citadel.",
            nextAiring = "Ep 19 in 2h 14m",
            episodes = buildEpisodes(24, "Obsidian Bell", "24m"),
            cast = listOf(
                CastMember("Kaito Renji", "Lead Sentinel", "Vaelen"),
                CastMember("Sora Takahashi", "Chronomancer", "Lyra"),
            ),
            comments = listOf(
                CommentItem("c1", "Akira_Dev", "2h ago", "Episode 18 crimson sky animation is incredible.", 42),
                CommentItem("c2", "Mina_K", "6h ago", "The orchestral drop right before the eclipse hits hard.", 19),
            ),
        ),
        AnimeEntry(
            id = "neon-monorail",
            title = "Neon Monorail District",
            nativeTitle = "ネオンモノレール区",
            studio = "MAPPA",
            artworkRes = R.drawable.azure,
            atmosphereKey = AtmosphereKey.AZURE,
            score = 8.9,
            popularityRank = 18,
            ratedRank = 15,
            popularityLabel = "1.2M popularity",
            season = "FALL 2026",
            format = "TV",
            airingStatus = "Airing",
            duration = "24m",
            source = "Light Novel",
            totalEpisodes = 12,
            watchedEpisodes = 9,
            status = WatchStatus.WATCHING,
            customLists = listOf("Weekend Binge"),
            genres = listOf("Sci-Fi", "Cyberpunk", "Mystery"),
            synopsis = "Suspended between rain-slicked maglev lines and subterranean data vaults, a rogue courier decodes an encrypted memory broadcast.",
            nextAiring = "Ep 10 tonight",
            episodes = buildEpisodes(12, "Rain Line", "24m"),
            cast = listOf(
                CastMember("Yuki Nishimura", "Courier", "Noa-09"),
                CastMember("Haruka Mori", "Analyst", "Rei"),
            ),
            comments = listOf(
                CommentItem("c3", "CyberDrifter", "4h ago", "Every rain reflection feels like physical liquid glass.", 31),
            ),
        ),
        AnimeEntry(
            id = "emerald-shrine",
            title = "Emerald Shrine",
            nativeTitle = "翡翠の社 · Hisui no Yashiro",
            studio = "KYOTO ANIMATION",
            artworkRes = R.drawable.verdant,
            atmosphereKey = AtmosphereKey.VERDANT,
            score = 9.1,
            popularityRank = 24,
            ratedRank = 11,
            popularityLabel = "980K popularity",
            season = "SUMMER 2026",
            format = "TV",
            airingStatus = "Finished",
            duration = "24m",
            source = "Manga",
            totalEpisodes = 12,
            watchedEpisodes = 12,
            status = WatchStatus.COMPLETED,
            customLists = listOf("Priority", "Atmospheric Fantasy"),
            genres = listOf("Fantasy", "Adventure", "Folklore"),
            synopsis = "High above misted floating terraces, an apprentice cartographer tends ancient moss bridges that connect sleeping forest spirits to the sky.",
            episodes = buildEpisodes(12, "Canopy Whisper", "24m"),
            cast = listOf(
                CastMember("Aoi Mizuno", "Cartographer", "Sen"),
                CastMember("Daiki Ito", "Shrine Keeper", "Hakuji"),
            ),
            comments = listOf(
                CommentItem("c4", "VerdantSoul", "1d ago", "Lushly painted fantasy finale of the decade.", 58),
            ),
        ),
        AnimeEntry(
            id = "amber-dusk",
            title = "Amber Dusk Horizon",
            nativeTitle = "琥珀の黄昏 · Kohaku no Tasogare",
            studio = "WIT STUDIO",
            artworkRes = R.drawable.amber,
            atmosphereKey = AtmosphereKey.AMBER,
            score = 8.5,
            popularityRank = 1,
            ratedRank = 69,
            popularityLabel = "1.1M popularity",
            season = "SPRING 2013",
            format = "TV",
            airingStatus = "Finished",
            duration = "24m",
            source = "Manga",
            totalEpisodes = 25,
            watchedEpisodes = 25,
            status = WatchStatus.COMPLETED,
            customLists = listOf("Weekend Binge"),
            genres = listOf("Drama", "Slice of Life", "Action"),
            synopsis = "As twilight bathes the skyline in molten gold, two classmates trace signals left behind on an abandoned rooftop radio tower.",
            episodes = buildEpisodes(25, "Golden Frequency", "24m"),
            cast = listOf(
                CastMember("Tatsuya Arai", "Radio Lead", "Ren"),
                CastMember("Natsuki Endo", "Sound Designer", "Kana"),
            ),
            comments = listOf(
                CommentItem("c5", "GoldenHour", "3d ago", "Rewatched twice this year — timeless sunset atmosphere.", 74),
            ),
        ),
        AnimeEntry(
            id = "crimson-zero",
            title = "Crimson Eclipse: Zero",
            nativeTitle = "紅蓮の日食 零",
            studio = "UFOTABLE",
            artworkRes = R.drawable.crimson,
            atmosphereKey = AtmosphereKey.CRIMSON,
            score = 9.0,
            popularityRank = 32,
            ratedRank = 19,
            popularityLabel = "740K popularity",
            season = "WINTER 2026",
            format = "Movie",
            airingStatus = "Finished",
            duration = "118m",
            source = "Original",
            totalEpisodes = 1,
            watchedEpisodes = 1,
            status = WatchStatus.COMPLETED,
            customLists = listOf("Sakuga Essentials"),
            genres = listOf("Dark Fantasy", "Action"),
            synopsis = "The theatrical prequel chronicling the first eclipse night when the obsidian citadel fell silent.",
            episodes = buildEpisodes(1, "The First Eclipse", "118m"),
            cast = listOf(CastMember("Kaito Renji", "Young Sentinel", "Vaelen")),
            comments = emptyList(),
        ),
        AnimeEntry(
            id = "azure-rain-protocol",
            title = "Azure Rain Protocol",
            nativeTitle = "蒼雨プロトコル",
            studio = "CLOVERWORKS",
            artworkRes = R.drawable.azure,
            atmosphereKey = AtmosphereKey.AZURE,
            score = 8.7,
            popularityRank = 41,
            ratedRank = 38,
            popularityLabel = "620K popularity",
            season = "WINTER 2027",
            format = "TV",
            airingStatus = "Airing",
            duration = "24m",
            source = "Original",
            totalEpisodes = 24,
            watchedEpisodes = 0,
            status = WatchStatus.PLAN_TO_WATCH,
            customLists = listOf("Priority"),
            genres = listOf("Sci-Fi", "Action", "Mystery"),
            synopsis = "An orbital weather grid begins writing prophetic code into rainfall across Sector 7.",
            episodes = buildEpisodes(24, "Sector Seven", "24m"),
            cast = listOf(CastMember("Haruka Mori", "Architect", "Kiri")),
            comments = emptyList(),
        ),
    )

    fun initialHistory(): List<WatchHistoryItem> = listOf(
        WatchHistoryItem("h1", "crimson-eclipse", "Crimson Eclipse", R.drawable.crimson, "TODAY · 21:15", "Watched Episode 18 · Crimson Eclipse", "Synced to AniList & MAL"),
        WatchHistoryItem("h2", "neon-monorail", "Neon Monorail District", R.drawable.azure, "TODAY · 19:40", "Resumed Episode 09 · Neon Monorail", "14m 20s remaining"),
        WatchHistoryItem("h3", "emerald-shrine", "Emerald Shrine", R.drawable.verdant, "YESTERDAY · 23:10", "Completed Episode 12 · Emerald Shrine", "Rated ★ 9.1 · Favorites"),
        WatchHistoryItem("h4", "amber-dusk", "Amber Dusk Horizon", R.drawable.amber, "DEC 15 · 20:05", "Rewatched Episode 25 · Amber Dusk", "Completed 25/25"),
    )

    fun initialNotifications(): List<NotificationItem> = listOf(
        NotificationItem("n1", "crimson-eclipse", "Episode 19 is now airing", "Crimson Eclipse · Ufotable · 12m ago", R.drawable.crimson, true),
        NotificationItem("n2", "neon-monorail", "Simulcast premiere tonight", "Neon Monorail District Ep 10 · 2h ago", R.drawable.azure, true),
        NotificationItem("n3", "emerald-shrine", "AniList & MAL synced", "4 entries updated automatically · 5h ago", R.drawable.verdant, true),
        NotificationItem("n4", "amber-dusk", "Season finale archived", "Amber Dusk Horizon completed · Yesterday", R.drawable.amber, false),
    )

    fun saveProgress(context: Context, animeId: String, watched: Int, status: WatchStatus) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putInt("ep_$animeId", watched)
            .putString("st_$animeId", status.name)
            .apply()
    }

    fun loadCatalog(context: Context): List<AnimeEntry> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return initialCatalog().map { entry ->
            val ep = prefs.getInt("ep_${entry.id}", entry.watchedEpisodes)
            val stName = prefs.getString("st_${entry.id}", entry.status.name)
            val st = runCatching { WatchStatus.valueOf(stName ?: entry.status.name) }.getOrDefault(entry.status)
            entry.copy(watchedEpisodes = ep, status = st)
        }
    }

    fun saveSettings(context: Context, settings: AppSettings) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
            .putBoolean("darkTheme", settings.darkTheme)
            .putBoolean("dynamicAura", settings.dynamicAura)
            .putBoolean("glassBlur", settings.glassBlurEnabled)
            .putBoolean("motion", settings.expressiveMotion)
            .putBoolean("autoSync", settings.autoSync)
            .putString("backendUrl", settings.backendUrl)
            .apply()
    }

    fun loadSettings(context: Context): AppSettings {
        val p = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return AppSettings(
            darkTheme = p.getBoolean("darkTheme", true),
            dynamicAura = p.getBoolean("dynamicAura", true),
            glassBlurEnabled = p.getBoolean("glassBlur", true),
            expressiveMotion = p.getBoolean("motion", true),
            autoSync = p.getBoolean("autoSync", true),
            backendUrl = p.getString("backendUrl", "http://10.0.2.2:8787") ?: "http://10.0.2.2:8787",
        )
    }

    fun resetAll(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply()
    }
}
