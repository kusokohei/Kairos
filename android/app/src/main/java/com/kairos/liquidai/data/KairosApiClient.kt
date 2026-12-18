package com.kairos.liquidai.data

import com.kairos.liquidai.R
import com.kairos.liquidai.model.AnimeEntry
import com.kairos.liquidai.model.AtmosphereKey
import com.kairos.liquidai.model.CastMember
import com.kairos.liquidai.model.CommentItem
import com.kairos.liquidai.model.EpisodeItem
import com.kairos.liquidai.model.ProviderConnection
import com.kairos.liquidai.model.SyncConflict
import com.kairos.liquidai.model.WatchHistoryItem
import com.kairos.liquidai.model.WatchStatus
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

data class HomeFeedResult(
    val trending: List<AnimeEntry>,
    val popular: List<AnimeEntry>,
    val seasonal: List<AnimeEntry>,
    val recommendations: List<AnimeEntry>,
    val genres: List<String>,
)

data class LibraryResult(
    val items: List<AnimeEntry>,
    val history: List<WatchHistoryItem>,
)

data class ProvidersStateResult(
    val providers: List<ProviderConnection>,
    val conflicts: List<SyncConflict>,
    val policy: String,
)

object KairosApiClient {
    private val client = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .build()

    private val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()

    private fun cleanBaseUrl(raw: String): String = raw.trim().trimEnd('/')

    private fun fallbackDrawable(key: AtmosphereKey): Int = when (key) {
        AtmosphereKey.CRIMSON -> R.drawable.crimson
        AtmosphereKey.AZURE -> R.drawable.azure
        AtmosphereKey.VERDANT -> R.drawable.verdant
        AtmosphereKey.AMBER -> R.drawable.amber
    }

    private fun parseAtmosphereKey(raw: String?): AtmosphereKey = when (raw?.lowercase()) {
        "crimson" -> AtmosphereKey.CRIMSON
        "verdant" -> AtmosphereKey.VERDANT
        "amber" -> AtmosphereKey.AMBER
        else -> AtmosphereKey.AZURE
    }

    private fun parseStatus(raw: String?): WatchStatus = when (raw?.lowercase()) {
        "watching", "current" -> WatchStatus.WATCHING
        "completed" -> WatchStatus.COMPLETED
        "on hold", "on_hold", "paused" -> WatchStatus.ON_HOLD
        "dropped" -> WatchStatus.DROPPED
        else -> WatchStatus.PLAN_TO_WATCH
    }

    private fun parseAnime(obj: JSONObject, libObj: JSONObject? = null): AnimeEntry {
        val atmo = parseAtmosphereKey(obj.optString("atmosphereKey"))
        val genresArr = obj.optJSONArray("genres") ?: JSONArray()
        val genres = (0 until genresArr.length()).mapNotNull { genresArr.optString(it).takeIf { g -> g.isNotBlank() } }

        val epArr = obj.optJSONArray("episodes") ?: JSONArray()
        val episodes = (0 until epArr.length()).mapNotNull { i ->
            val e = epArr.optJSONObject(i) ?: return@mapNotNull null
            EpisodeItem(
                number = e.optInt("number", i + 1),
                title = e.optString("title", "Episode ${i + 1}"),
                duration = e.optString("duration", "24m"),
                synopsis = e.optString("synopsis", ""),
            )
        }

        val castArr = obj.optJSONArray("cast") ?: JSONArray()
        val cast = (0 until castArr.length()).mapNotNull { i ->
            val c = castArr.optJSONObject(i) ?: return@mapNotNull null
            CastMember(
                name = c.optString("name", ""),
                role = c.optString("role", ""),
                character = c.optString("character", ""),
            )
        }

        val clArr = (libObj ?: obj).optJSONArray("customLists") ?: JSONArray()
        val customLists = (0 until clArr.length()).mapNotNull { clArr.optString(it).takeIf { s -> s.isNotBlank() } }

        val artworkUrl = obj.optString("artwork").takeIf { it.startsWith("http") }
        val bannerUrl = obj.optString("bannerImage").takeIf { it.startsWith("http") }
        val status = parseStatus(libObj?.optString("status") ?: obj.optString("status"))
        val watched = libObj?.optInt("watchedEpisodes", 0) ?: obj.optInt("watchedEpisodes", 0)
        val ratingVal = if (libObj != null && !libObj.isNull("personalRating")) libObj.optDouble("personalRating") else null

        return AnimeEntry(
            id = obj.optString("id"),
            title = obj.optString("title", "Untitled"),
            nativeTitle = obj.optString("nativeTitle", obj.optString("romajiTitle", "")),
            studio = obj.optString("studio", "STUDIO"),
            artworkRes = fallbackDrawable(atmo),
            artworkUrl = artworkUrl,
            bannerUrl = bannerUrl,
            artworkProvider = obj.optString("artworkProvider", "anilist"),
            atmosphereKey = atmo,
            score = obj.optDouble("score", 0.0),
            popularityRank = obj.optInt("popularityRank", 9999),
            ratedRank = obj.optInt("ratedRank", 9999),
            popularityLabel = obj.optString("popularityLabel", ""),
            season = obj.optString("season", "TBA"),
            format = obj.optString("format", "TV"),
            airingStatus = obj.optString("airingStatus", "Finished"),
            duration = obj.optString("duration", "24m"),
            source = obj.optString("source", "Original"),
            totalEpisodes = obj.optInt("totalEpisodes", 12).coerceAtLeast(1),
            watchedEpisodes = watched,
            status = status,
            inLibrary = libObj != null,
            personalRating = ratingVal,
            isFavourite = libObj?.optBoolean("isFavourite", false) ?: false,
            notes = libObj?.optString("notes", "") ?: "",
            customLists = customLists,
            genres = genres,
            synopsis = obj.optString("synopsis", "No synopsis available."),
            nextAiring = obj.optString("nextAiring").takeIf { it.isNotBlank() && it != "null" },
            episodes = episodes,
            cast = cast,
            comments = emptyList(),
        )
    }

    private suspend fun executeJson(request: Request): JSONObject = withContext(Dispatchers.IO) {
        client.newCall(request).execute().use { resp ->
            val bodyStr = resp.body?.string().orEmpty()
            val json = runCatching { JSONObject(bodyStr) }.getOrElse { JSONObject() }
            if (!resp.isSuccessful) {
                val errMsg = json.optString("error").ifBlank { "HTTP ${resp.code}" }
                throw IllegalStateException(errMsg)
            }
            json
        }
    }

    suspend fun fetchHomeFeed(baseUrl: String): HomeFeedResult {
        val url = "${cleanBaseUrl(baseUrl)}/api/home"
        val json = executeJson(Request.Builder().url(url).get().build())

        fun parseArray(name: String): List<AnimeEntry> {
            val arr = json.optJSONArray(name) ?: JSONArray()
            return (0 until arr.length()).mapNotNull { arr.optJSONObject(it)?.let { o -> parseAnime(o) } }
        }
        val gArr = json.optJSONArray("genres") ?: JSONArray()
        val genres = (0 until gArr.length()).mapNotNull { gArr.optString(it).takeIf { s -> s.isNotBlank() } }

        return HomeFeedResult(
            trending = parseArray("trending"),
            popular = parseArray("popular"),
            seasonal = parseArray("seasonal"),
            recommendations = parseArray("recommendations"),
            genres = genres,
        )
    }

    suspend fun fetchDiscover(
        baseUrl: String,
        genre: String?,
        sort: String,
    ): List<AnimeEntry> {
        val params = mutableListOf("sort=${URLEncoder.encode(sort, "UTF-8")}")
        if (!genre.isNullOrBlank() && genre != "All") {
            params.add("genre=${URLEncoder.encode(genre, "UTF-8")}")
        }
        val url = "${cleanBaseUrl(baseUrl)}/api/discover?${params.joinToString("&")}"
        val json = executeJson(Request.Builder().url(url).get().build())
        val arr = json.optJSONArray("items") ?: JSONArray()
        return (0 until arr.length()).mapNotNull { arr.optJSONObject(it)?.let { o -> parseAnime(o) } }
    }

    suspend fun searchAnime(
        baseUrl: String,
        query: String,
        genre: String? = null,
    ): List<AnimeEntry> {
        val params = mutableListOf<String>()
        if (query.isNotBlank()) params.add("q=${URLEncoder.encode(query.trim(), "UTF-8")}")
        if (!genre.isNullOrBlank() && genre != "All") params.add("genre=${URLEncoder.encode(genre, "UTF-8")}")
        val url = "${cleanBaseUrl(baseUrl)}/api/search?${params.joinToString("&")}"
        val json = executeJson(Request.Builder().url(url).get().build())
        val arr = json.optJSONArray("items") ?: JSONArray()
        return (0 until arr.length()).mapNotNull { arr.optJSONObject(it)?.let { o -> parseAnime(o) } }
    }

    suspend fun fetchAnimeDetails(baseUrl: String, animeId: String): AnimeEntry {
        val url = "${cleanBaseUrl(baseUrl)}/api/anime/${URLEncoder.encode(animeId, "UTF-8")}"
        val json = executeJson(Request.Builder().url(url).get().build())
        val animeObj = json.getJSONObject("anime")
        val libObj = json.optJSONObject("libraryEntry")
        val cArr = json.optJSONArray("comments") ?: JSONArray()
        val comments = (0 until cArr.length()).mapNotNull { i ->
            val c = cArr.optJSONObject(i) ?: return@mapNotNull null
            CommentItem(
                id = c.optString("id"),
                author = c.optString("author", "User"),
                timestamp = c.optString("timestamp", "Just now"),
                text = c.optString("text", ""),
                likes = c.optInt("likes", 1),
            )
        }
        return parseAnime(animeObj, libObj).copy(comments = comments)
    }

    suspend fun postComment(baseUrl: String, animeId: String, text: String): CommentItem {
        val url = "${cleanBaseUrl(baseUrl)}/api/anime/${URLEncoder.encode(animeId, "UTF-8")}/comments"
        val body = JSONObject().put("text", text).toString().toRequestBody(JSON_MEDIA)
        val json = executeJson(Request.Builder().url(url).post(body).build())
        val c = json.getJSONObject("comment")
        return CommentItem(
            id = c.optString("id"),
            author = c.optString("author", "Kairos_User"),
            timestamp = c.optString("timestamp", "Just now"),
            text = c.optString("text", text),
            likes = c.optInt("likes", 1),
        )
    }

    suspend fun fetchLibrary(baseUrl: String): LibraryResult {
        val url = "${cleanBaseUrl(baseUrl)}/api/library"
        val json = executeJson(Request.Builder().url(url).get().build())
        val itemsArr = json.optJSONArray("items") ?: JSONArray()
        val items = (0 until itemsArr.length()).mapNotNull { i ->
            val libObj = itemsArr.optJSONObject(i) ?: return@mapNotNull null
            val animeObj = libObj.optJSONObject("anime") ?: return@mapNotNull null
            parseAnime(animeObj, libObj)
        }
        val histArr = json.optJSONArray("history") ?: JSONArray()
        val history = (0 until histArr.length()).mapNotNull { i ->
            val h = histArr.optJSONObject(i) ?: return@mapNotNull null
            WatchHistoryItem(
                id = h.optString("id"),
                animeId = h.optString("animeId"),
                animeTitle = h.optString("animeTitle"),
                artworkRes = R.drawable.azure,
                artworkUrl = h.optString("artwork").takeIf { it.startsWith("http") },
                timestamp = h.optString("timestamp"),
                action = h.optString("action"),
                detail = h.optString("detail"),
            )
        }
        return LibraryResult(items = items, history = history)
    }

    suspend fun upsertLibraryEntry(
        baseUrl: String,
        animeId: String,
        status: WatchStatus? = null,
        watchedEpisodes: Int? = null,
        personalRating: Double? = null,
        isFavourite: Boolean? = null,
        notes: String? = null,
        toggleCustomList: String? = null,
        autoPush: Boolean = true,
    ): AnimeEntry {
        val url = "${cleanBaseUrl(baseUrl)}/api/library/${URLEncoder.encode(animeId, "UTF-8")}"
        val payload = JSONObject().put("autoPush", autoPush)
        if (status != null) payload.put("status", status.label)
        if (watchedEpisodes != null) payload.put("watchedEpisodes", watchedEpisodes)
        if (personalRating != null) payload.put("personalRating", personalRating)
        if (isFavourite != null) payload.put("isFavourite", isFavourite)
        if (notes != null) payload.put("notes", notes)
        if (toggleCustomList != null) payload.put("toggleCustomList", toggleCustomList)

        val json = executeJson(Request.Builder().url(url).put(payload.toString().toRequestBody(JSON_MEDIA)).build())
        val libObj = json.getJSONObject("entry")
        return parseAnime(libObj.getJSONObject("anime"), libObj)
    }

    suspend fun fetchProviders(baseUrl: String): ProvidersStateResult {
        val url = "${cleanBaseUrl(baseUrl)}/api/providers"
        val json = executeJson(Request.Builder().url(url).get().build())
        val pArr = json.optJSONArray("providers") ?: JSONArray()
        val providers = (0 until pArr.length()).mapNotNull { i ->
            val p = pArr.optJSONObject(i) ?: return@mapNotNull null
            ProviderConnection(
                provider = p.optString("provider"),
                displayName = p.optString("displayName"),
                connected = p.optBoolean("connected"),
                configured = p.optBoolean("configured"),
                externalUsername = p.optString("externalUsername").takeIf { it.isNotBlank() && it != "null" },
                lastSyncAt = p.optString("lastSyncAt").takeIf { it.isNotBlank() && it != "null" },
                status = p.optString("status"),
            )
        }
        val cArr = json.optJSONArray("conflicts") ?: JSONArray()
        val conflicts = (0 until cArr.length()).mapNotNull { i ->
            val c = cArr.optJSONObject(i) ?: return@mapNotNull null
            val loc = c.getJSONObject("localSnapshot")
            val rem = c.getJSONObject("remoteSnapshot")
            SyncConflict(
                id = c.optString("id"),
                animeId = c.optString("animeId"),
                animeTitle = c.optString("animeTitle"),
                provider = c.optString("provider"),
                localStatus = loc.optString("status"),
                localEpisodes = loc.optInt("watchedEpisodes"),
                remoteStatus = rem.optString("status"),
                remoteEpisodes = rem.optInt("watchedEpisodes"),
            )
        }
        return ProvidersStateResult(providers = providers, conflicts = conflicts, policy = json.optString("policy", "ask"))
    }

    suspend fun getOAuthAuthorizeUrl(baseUrl: String, provider: String): String {
        val url = "${cleanBaseUrl(baseUrl)}/api/auth/$provider/start"
        val json = executeJson(Request.Builder().url(url).get().build())
        return json.getString("authorizeUrl")
    }

    suspend fun loginKitsu(baseUrl: String, username: String, password: String) {
        val url = "${cleanBaseUrl(baseUrl)}/api/auth/kitsu/login"
        val body = JSONObject().put("username", username).put("password", password)
        executeJson(Request.Builder().url(url).post(body.toString().toRequestBody(JSON_MEDIA)).build())
    }

    suspend fun disconnectProvider(baseUrl: String, provider: String) {
        val url = "${cleanBaseUrl(baseUrl)}/api/providers/$provider/disconnect"
        executeJson(Request.Builder().url(url).post("{}".toRequestBody(JSON_MEDIA)).build())
    }

    suspend fun syncAll(baseUrl: String) {
        val url = "${cleanBaseUrl(baseUrl)}/api/sync"
        executeJson(Request.Builder().url(url).post("{}".toRequestBody(JSON_MEDIA)).build())
    }

    suspend fun resolveConflict(baseUrl: String, conflictId: String, choice: String) {
        val url = "${cleanBaseUrl(baseUrl)}/api/sync/conflicts/$conflictId/resolve"
        val body = JSONObject().put("choice", choice)
        executeJson(Request.Builder().url(url).post(body.toString().toRequestBody(JSON_MEDIA)).build())
    }
}
