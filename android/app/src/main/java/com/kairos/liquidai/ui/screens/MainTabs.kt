package com.kairos.liquidai.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kairos.liquidai.R
import com.kairos.liquidai.data.KairosApiClient
import com.kairos.liquidai.model.AnimeEntry
import com.kairos.liquidai.model.AppSettings
import com.kairos.liquidai.model.AtmosphereKey
import com.kairos.liquidai.model.ProviderConnection
import com.kairos.liquidai.model.SyncConflict
import com.kairos.liquidai.model.WatchHistoryItem
import com.kairos.liquidai.model.WatchStatus
import com.kairos.liquidai.ui.components.AnimeArtworkImage
import com.kairos.liquidai.ui.components.AnimePosterCard
import com.kairos.liquidai.ui.components.ContinueWatchingRow
import com.kairos.liquidai.ui.components.LiquidChip
import com.kairos.liquidai.ui.components.LiquidGlassLevel
import com.kairos.liquidai.ui.components.LiquidGlassSurface
import com.kairos.liquidai.ui.theme.LiquidTokens
import com.kairos.liquidai.ui.theme.LocalLiquidPalette
import kotlinx.coroutines.delay

@Composable
fun HomeScreen(
    trending: List<AnimeEntry>,
    seasonal: List<AnimeEntry>,
    library: List<AnimeEntry>,
    loading: Boolean,
    error: String?,
    unreadCount: Int,
    onRetry: () -> Unit,
    onSelectAnime: (String) -> Unit,
    onQuickAdvance: (String) -> Unit,
    onOpenNotifications: () -> Unit,
) {
    val palette = LocalLiquidPalette.current
    val featured = trending.firstOrNull() ?: library.firstOrNull()
    val watching = library.filter { it.status == WatchStatus.WATCHING }.ifEmpty { trending.take(3) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Image(
                    painter = painterResource(id = R.drawable.avatar),
                    contentDescription = "Kairos_User",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .border(1.5.dp, palette.accentPrimary, CircleShape),
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "LIQUID AI PLATFORM",
                        style = MaterialTheme.typography.labelSmall,
                        color = palette.accentPrimary,
                    )
                    Text(
                        text = "Kairos_User",
                        style = MaterialTheme.typography.titleLarge,
                        color = palette.textPrimary,
                    )
                }
                LiquidGlassSurface(
                    modifier = Modifier
                        .size(44.dp)
                        .clickable(onClick = onOpenNotifications),
                    level = LiquidGlassLevel.CLEAR,
                    shape = CircleShape,
                ) {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Rounded.Notifications,
                            contentDescription = "Notifications",
                            tint = palette.textPrimary,
                            modifier = Modifier.size(20.dp),
                        )
                        if (unreadCount > 0) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(10.dp)
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(palette.accentPrimary),
                            )
                        }
                    }
                }
            }
        }

        if (loading && featured == null) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(220.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    CircularProgressIndicator(color = palette.accentPrimary)
                }
            }
        } else if (error != null && featured == null) {
            item {
                LiquidGlassSurface(
                    modifier = Modifier.fillMaxWidth(),
                    level = LiquidGlassLevel.FROSTED,
                    shape = RoundedCornerShape(22.dp),
                    accentRim = LiquidTokens.Crimson400,
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Text("BACKEND CONNECTION ERROR", style = MaterialTheme.typography.labelSmall, color = LiquidTokens.Crimson400)
                        Text(error, style = MaterialTheme.typography.bodyMedium, color = palette.textSecondary)
                        Button(onClick = onRetry) {
                            Icon(Icons.Rounded.Refresh, null)
                            Spacer(Modifier.width(6.dp))
                            Text("Retry")
                        }
                    }
                }
            }
        } else if (featured != null) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(220.dp)
                        .clip(RoundedCornerShape(28.dp))
                        .border(1.dp, palette.glassBorder, RoundedCornerShape(28.dp))
                        .clickable { onSelectAnime(featured.id) },
                ) {
                    AnimeArtworkImage(
                        url = featured.bannerUrl ?: featured.artworkUrl,
                        fallbackRes = featured.artworkRes,
                        contentDescription = featured.title,
                        modifier = Modifier.fillMaxSize(),
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    listOf(Color(0x2206080E), Color(0xE606080E)),
                                ),
                            ),
                    )
                    Column(
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = "TRENDING SPOTLIGHT · ${featured.studio}",
                            style = MaterialTheme.typography.labelSmall,
                            color = LiquidTokens.Crimson400,
                        )
                        Text(
                            text = featured.title,
                            style = MaterialTheme.typography.headlineLarge,
                            color = LiquidTokens.Pearl50,
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Button(
                                onClick = { onSelectAnime(featured.id) },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = palette.accentPrimary,
                                    contentColor = palette.accentOnPrimary,
                                ),
                                shape = CircleShape,
                            ) {
                                Icon(Icons.Rounded.PlayArrow, null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Open Details", fontWeight = FontWeight.Bold)
                            }
                            Text(
                                text = "★ ${featured.score} · ${featured.totalEpisodes} EP",
                                style = MaterialTheme.typography.bodyMedium,
                                color = LiquidTokens.Slate300,
                            )
                        }
                    }
                }
            }

            item {
                Text(
                    text = "Jump Back In",
                    style = MaterialTheme.typography.titleLarge,
                    color = palette.textPrimary,
                )
            }
            items(watching.take(3), key = { it.id }) { item ->
                ContinueWatchingRow(
                    anime = item,
                    onClick = { onSelectAnime(item.id) },
                    onQuickAdvance = { onQuickAdvance(item.id) },
                )
            }

            item {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = "Trending Now · Live AniList",
                        style = MaterialTheme.typography.titleLarge,
                        color = palette.textPrimary,
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                        items(trending, key = { it.id }) { anime ->
                            AnimePosterCard(
                                anime = anime,
                                onClick = { onSelectAnime(anime.id) },
                                modifier = Modifier.width(152.dp),
                            )
                        }
                    }
                }
            }

            if (seasonal.isNotEmpty()) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text(
                            text = "This Season (${seasonal.first().season})",
                            style = MaterialTheme.typography.titleLarge,
                            color = palette.textPrimary,
                        )
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                            items(seasonal, key = { "sea_${it.id}" }) { anime ->
                                AnimePosterCard(
                                    anime = anime,
                                    onClick = { onSelectAnime(anime.id) },
                                    modifier = Modifier.width(152.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun DiscoverScreen(
    backendUrl: String,
    initialCatalog: List<AnimeEntry>,
    genres: List<String>,
    onSelectAnime: (String) -> Unit,
) {
    val palette = LocalLiquidPalette.current
    var sortKey by remember { mutableStateOf("trending") }
    var genre by remember { mutableStateOf("All") }
    var items by remember { mutableStateOf(initialCatalog) }
    var loading by remember { mutableStateOf(false) }

    LaunchedEffect(backendUrl, sortKey, genre) {
        loading = true
        runCatching { KairosApiClient.fetchDiscover(backendUrl, genre, sortKey) }
            .onSuccess { items = it }
        loading = false
    }

    val genreChips = listOf("All") + (genres.take(8).ifEmpty { listOf("Action", "Fantasy", "Sci-Fi", "Drama") })

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "LIVE CHARTS & SIMULCAST",
                    style = MaterialTheme.typography.labelSmall,
                    color = palette.accentPrimary,
                )
                Text(
                    text = "Trending & Seasonal",
                    style = MaterialTheme.typography.headlineLarge,
                    color = palette.textPrimary,
                )
            }
        }

        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                listOf("trending" to "Trending", "popular" to "Popular", "score" to "Top Rated", "newest" to "Newest").forEach { (k, lbl) ->
                    LiquidChip(lbl, sortKey == k, { sortKey = k })
                }
            }
        }

        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                genreChips.forEach { g ->
                    LiquidChip(g, genre == g, { genre = g })
                }
            }
        }

        if (loading) {
            item {
                Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = palette.accentPrimary)
                }
            }
        } else {
            items(items.chunked(2)) { pair ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    pair.forEach { anime ->
                        AnimePosterCard(
                            anime = anime,
                            onClick = { onSelectAnime(anime.id) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (pair.size == 1) Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
fun SearchScreen(
    backendUrl: String,
    fallbackCatalog: List<AnimeEntry>,
    onSelectAnime: (String) -> Unit,
) {
    val palette = LocalLiquidPalette.current
    var query by remember { mutableStateOf("") }
    var selectedAura by remember { mutableStateOf<AtmosphereKey?>(null) }
    var remoteResults by remember { mutableStateOf(fallbackCatalog) }
    var loading by remember { mutableStateOf(false) }

    LaunchedEffect(backendUrl, query) {
        delay(300)
        loading = true
        runCatching { KairosApiClient.searchAnime(backendUrl, query) }
            .onSuccess { remoteResults = it }
        loading = false
    }

    val results = remember(remoteResults, selectedAura) {
        if (selectedAura == null) remoteResults
        else remoteResults.filter { it.atmosphereKey == selectedAura }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Text(
                text = "Search & Atmosphere",
                style = MaterialTheme.typography.headlineLarge,
                color = palette.textPrimary,
            )
        }

        item {
            LiquidGlassSurface(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                level = LiquidGlassLevel.FROSTED,
                shape = CircleShape,
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Icon(Icons.Rounded.Search, null, tint = palette.textMuted)
                    Box(modifier = Modifier.weight(1f)) {
                        if (query.isEmpty()) {
                            Text(
                                text = "Search AniList, Kitsu & MAL...",
                                color = palette.textMuted,
                                style = MaterialTheme.typography.bodyLarge,
                            )
                        }
                        BasicTextField(
                            value = query,
                            onValueChange = { query = it },
                            singleLine = true,
                            textStyle = TextStyle(color = palette.textPrimary, fontSize = 15.sp),
                            cursorBrush = SolidColor(palette.accentPrimary),
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
            }
        }

        item {
            Text(
                text = "EXPLORE BY ATMOSPHERE",
                style = MaterialTheme.typography.labelSmall,
                color = palette.accentPrimary,
            )
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                LiquidChip("All", selectedAura == null, { selectedAura = null })
                LiquidChip("Crimson", selectedAura == AtmosphereKey.CRIMSON, { selectedAura = AtmosphereKey.CRIMSON }, LiquidTokens.Crimson400)
                LiquidChip("Azure", selectedAura == AtmosphereKey.AZURE, { selectedAura = AtmosphereKey.AZURE }, LiquidTokens.Azure300)
                LiquidChip("Verdant", selectedAura == AtmosphereKey.VERDANT, { selectedAura = AtmosphereKey.VERDANT }, LiquidTokens.Verdant300)
                LiquidChip("Amber", selectedAura == AtmosphereKey.AMBER, { selectedAura = AtmosphereKey.AMBER }, LiquidTokens.Amber300)
            }
        }

        if (loading) {
            item {
                Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = palette.accentPrimary)
                }
            }
        } else if (results.isEmpty()) {
            item {
                Text("No matching anime found.", color = palette.textMuted, modifier = Modifier.padding(16.dp))
            }
        } else {
            items(results.chunked(2)) { pair ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    pair.forEach { anime ->
                        AnimePosterCard(
                            anime = anime,
                            onClick = { onSelectAnime(anime.id) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (pair.size == 1) Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
fun LibraryScreen(
    library: List<AnimeEntry>,
    history: List<WatchHistoryItem>,
    conflicts: List<SyncConflict>,
    onSelectAnime: (String) -> Unit,
    onResolveConflict: (String, String) -> Unit,
) {
    val palette = LocalLiquidPalette.current
    var segment by remember { mutableStateOf("All") }

    val items = remember(library, segment) {
        when (segment) {
            "Watching" -> library.filter { it.status == WatchStatus.WATCHING }
            "Completed" -> library.filter { it.status == WatchStatus.COMPLETED }
            "Planning" -> library.filter { it.status == WatchStatus.PLAN_TO_WATCH }
            "On Hold" -> library.filter { it.status == WatchStatus.ON_HOLD }
            "Dropped" -> library.filter { it.status == WatchStatus.DROPPED }
            "Favourites" -> library.filter { it.isFavourite }
            else -> library
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "UNIFIED ANIME LIBRARY",
                    style = MaterialTheme.typography.labelSmall,
                    color = palette.accentPrimary,
                )
                Text(
                    text = "My Watchlist & History (${library.size})",
                    style = MaterialTheme.typography.headlineLarge,
                    color = palette.textPrimary,
                )
            }
        }

        if (conflicts.isNotEmpty()) {
            items(conflicts, key = { it.id }) { c ->
                LiquidGlassSurface(
                    modifier = Modifier.fillMaxWidth(),
                    level = LiquidGlassLevel.FROSTED,
                    shape = RoundedCornerShape(18.dp),
                    accentRim = LiquidTokens.Crimson400,
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Sync Conflict · ${c.animeTitle} (${c.provider.uppercase()})", fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        Text("Local: ${c.localStatus} (${c.localEpisodes} EP) vs Remote: ${c.remoteStatus} (${c.remoteEpisodes} EP)", color = palette.textMuted, fontSize = 12.sp)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            LiquidChip("Keep Local", true, { onResolveConflict(c.id, "keep_local") })
                            LiquidChip("Use Provider", false, { onResolveConflict(c.id, "keep_remote") })
                            LiquidChip("Merge", false, { onResolveConflict(c.id, "merge") })
                        }
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                listOf("All", "Watching", "Completed", "Planning", "On Hold", "Dropped", "Favourites", "History").forEach { seg ->
                    LiquidChip(seg, segment == seg, { segment = seg })
                }
            }
        }

        if (segment == "History") {
            items(history, key = { it.id }) { h ->
                LiquidGlassSurface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelectAnime(h.animeId) },
                    level = LiquidGlassLevel.FROSTED,
                    shape = RoundedCornerShape(18.dp),
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        AnimeArtworkImage(
                            url = h.artworkUrl,
                            fallbackRes = h.artworkRes,
                            contentDescription = h.animeTitle,
                            modifier = Modifier
                                .size(44.dp, 58.dp)
                                .clip(RoundedCornerShape(10.dp)),
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Text(h.timestamp, style = MaterialTheme.typography.labelSmall, color = palette.accentPrimary)
                            Text(h.action, style = MaterialTheme.typography.titleMedium, color = palette.textPrimary)
                            Text(h.detail, style = MaterialTheme.typography.bodyMedium, color = palette.textMuted)
                        }
                    }
                }
            }
        } else if (items.isEmpty()) {
            item {
                Text("No anime in this list yet.", color = palette.textMuted, modifier = Modifier.padding(12.dp))
            }
        } else {
            items(items.chunked(2)) { pair ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    pair.forEach { anime ->
                        AnimePosterCard(
                            anime = anime,
                            onClick = { onSelectAnime(anime.id) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (pair.size == 1) Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
fun StatsAndSettingsScreen(
    library: List<AnimeEntry>,
    providers: List<ProviderConnection>,
    settings: AppSettings,
    syncStatusMsg: String?,
    onUpdateSettings: (AppSettings) -> Unit,
    onConnectOAuth: (String) -> Unit,
    onLoginKitsu: (String, String) -> Unit,
    onDisconnectProvider: (String) -> Unit,
    onSyncAll: () -> Unit,
) {
    val palette = LocalLiquidPalette.current
    val totalEpisodes = library.sumOf { it.watchedEpisodes }
    val completedCount = library.count { it.status == WatchStatus.COMPLETED }
    val meanScore = if (library.isNotEmpty()) library.map { it.personalRating ?: it.score }.average() else 0.0
    val daysWatched = (totalEpisodes * 24.0) / 60.0 / 24.0

    var backendDraft by remember(settings.backendUrl) { mutableStateOf(settings.backendUrl) }
    var kitsuUser by remember { mutableStateOf("") }
    var kitsuPass by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "ANIME TELEMETRY & SYNC",
                    style = MaterialTheme.typography.labelSmall,
                    color = palette.accentPrimary,
                )
                Text(
                    text = "Stats, Trackers & Settings",
                    style = MaterialTheme.typography.headlineLarge,
                    color = palette.textPrimary,
                )
            }
        }

        item {
            LiquidGlassSurface(
                modifier = Modifier.fillMaxWidth(),
                level = LiquidGlassLevel.FROSTED,
                shape = RoundedCornerShape(24.dp),
                accentRim = palette.accentPrimary,
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text(
                        text = String.format("%.1f Days Watched", daysWatched),
                        style = MaterialTheme.typography.headlineLarge,
                        color = palette.textPrimary,
                    )
                    Text(
                        text = "$totalEpisodes Episodes · ${String.format("%.1f", meanScore)} Mean Score · $completedCount Completed",
                        style = MaterialTheme.typography.bodyMedium,
                        color = palette.accentPrimary,
                    )
                }
            }
        }

        // Cross-platform Trackers
        item {
            LiquidGlassSurface(
                modifier = Modifier.fillMaxWidth(),
                level = LiquidGlassLevel.FROSTED,
                shape = RoundedCornerShape(24.dp),
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("CONNECTED TRACKERS", style = MaterialTheme.typography.labelSmall, color = palette.accentPrimary)
                        LiquidChip("Sync All", true, onSyncAll)
                    }
                    if (!syncStatusMsg.isNullOrBlank()) {
                        Text(syncStatusMsg, color = palette.accentPrimary, fontSize = 12.sp)
                    }
                    providers.forEach { p ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color.White.copy(alpha = 0.04f))
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(p.displayName, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Text(
                                    text = if (p.connected) "✓ ${p.externalUsername ?: "Connected"}" else p.status,
                                    color = if (p.connected) LiquidTokens.Verdant300 else palette.textMuted,
                                    fontSize = 12.sp,
                                )
                            }
                            if (p.connected) {
                                LiquidChip("Disconnect", false, { onDisconnectProvider(p.provider) }, LiquidTokens.Crimson400)
                            } else if (p.provider == "kitsu") {
                                BasicTextField(
                                    value = kitsuUser,
                                    onValueChange = { kitsuUser = it },
                                    singleLine = true,
                                    textStyle = TextStyle(color = palette.textPrimary, fontSize = 13.sp),
                                    decorationBox = { inner ->
                                        Box(Modifier.fillMaxWidth().background(Color.White.copy(alpha = 0.06f), RoundedCornerShape(8.dp)).padding(8.dp)) {
                                            if (kitsuUser.isEmpty()) Text("Kitsu email/username", color = palette.textMuted, fontSize = 12.sp)
                                            inner()
                                        }
                                    },
                                )
                                BasicTextField(
                                    value = kitsuPass,
                                    onValueChange = { kitsuPass = it },
                                    singleLine = true,
                                    visualTransformation = PasswordVisualTransformation(),
                                    textStyle = TextStyle(color = palette.textPrimary, fontSize = 13.sp),
                                    decorationBox = { inner ->
                                        Box(Modifier.fillMaxWidth().background(Color.White.copy(alpha = 0.06f), RoundedCornerShape(8.dp)).padding(8.dp)) {
                                            if (kitsuPass.isEmpty()) Text("Kitsu password", color = palette.textMuted, fontSize = 12.sp)
                                            inner()
                                        }
                                    },
                                )
                                LiquidChip("Connect Kitsu", true, {
                                    onLoginKitsu(kitsuUser, kitsuPass)
                                    kitsuPass = ""
                                })
                            } else if (p.configured) {
                                LiquidChip("Connect ${p.displayName} OAuth", true, { onConnectOAuth(p.provider) })
                            }
                        }
                    }
                }
            }
        }

        // Engine & Backend URL Settings
        item {
            LiquidGlassSurface(
                modifier = Modifier.fillMaxWidth(),
                level = LiquidGlassLevel.FROSTED,
                shape = RoundedCornerShape(24.dp),
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Text(
                        text = "LIQUID AI ENGINE",
                        style = MaterialTheme.typography.labelSmall,
                        color = palette.accentPrimary,
                    )
                    SettingToggleRow(
                        title = "Obsidian Dark Mode",
                        subtitle = "Toggle Obsidian Dark vs Silk Pearl Light",
                        checked = settings.darkTheme,
                        onCheckedChange = { onUpdateSettings(settings.copy(darkTheme = it)) },
                    )
                    SettingToggleRow(
                        title = "Dynamic Artwork Aura",
                        subtitle = "Extract dominant & vibrant palette from anime art",
                        checked = settings.dynamicAura,
                        onCheckedChange = { onUpdateSettings(settings.copy(dynamicAura = it)) },
                    )
                    SettingToggleRow(
                        title = "Expressive Motion",
                        subtitle = "Spring physics and organic liquid drift",
                        checked = settings.expressiveMotion,
                        onCheckedChange = { onUpdateSettings(settings.copy(expressiveMotion = it)) },
                    )
                    SettingToggleRow(
                        title = "Auto-Push Sync",
                        subtitle = "Push episode updates to connected trackers",
                        checked = settings.autoSync,
                        onCheckedChange = { onUpdateSettings(settings.copy(autoSync = it)) },
                    )

                    Text("Backend API URL", style = MaterialTheme.typography.titleMedium, color = palette.textPrimary)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        BasicTextField(
                            value = backendDraft,
                            onValueChange = { backendDraft = it },
                            singleLine = true,
                            textStyle = TextStyle(color = palette.textPrimary, fontSize = 13.sp),
                            modifier = Modifier
                                .weight(1f)
                                .background(Color.White.copy(alpha = 0.06f), RoundedCornerShape(10.dp))
                                .padding(10.dp),
                        )
                        LiquidChip("Save", true, { onUpdateSettings(settings.copy(backendUrl = backendDraft)) })
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    val palette = LocalLiquidPalette.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium, color = palette.textPrimary)
            Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = palette.textMuted)
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}
