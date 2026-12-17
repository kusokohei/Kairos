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
import androidx.compose.foundation.layout.aspectRatio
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
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kairos.liquidai.R
import com.kairos.liquidai.model.AnimeEntry
import com.kairos.liquidai.model.AppSettings
import com.kairos.liquidai.model.AtmosphereKey
import com.kairos.liquidai.model.WatchHistoryItem
import com.kairos.liquidai.model.WatchStatus
import com.kairos.liquidai.ui.components.AnimePosterCard
import com.kairos.liquidai.ui.components.ContinueWatchingRow
import com.kairos.liquidai.ui.components.LiquidChip
import com.kairos.liquidai.ui.components.LiquidGlassLevel
import com.kairos.liquidai.ui.components.LiquidGlassSurface
import com.kairos.liquidai.ui.theme.LiquidTokens
import com.kairos.liquidai.ui.theme.LocalLiquidPalette

@Composable
fun HomeScreen(
    catalog: List<AnimeEntry>,
    unreadCount: Int,
    onSelectAnime: (String) -> Unit,
    onQuickAdvance: (String) -> Unit,
    onOpenNotifications: () -> Unit,
) {
    val palette = LocalLiquidPalette.current
    val featured = catalog.first()
    val watching = catalog.filter { it.status == WatchStatus.WATCHING }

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
                    contentDescription = "Akira_Dev",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .border(1.5.dp, palette.accentPrimary, CircleShape),
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "GOOD EVENING",
                        style = MaterialTheme.typography.labelSmall,
                        color = palette.accentPrimary,
                    )
                    Text(
                        text = "Akira_Dev",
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

        // Featured Spotlight Banner
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(220.dp)
                    .clip(RoundedCornerShape(28.dp))
                    .border(1.dp, palette.glassBorder, RoundedCornerShape(28.dp))
                    .clickable { onSelectAnime(featured.id) },
            ) {
                Image(
                    painter = painterResource(id = featured.artworkRes),
                    contentDescription = featured.title,
                    contentScale = ContentScale.Crop,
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
                        text = "SIMULCAST SPOTLIGHT · ${featured.studio}",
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
                            Text("Watch Now", fontWeight = FontWeight.Bold)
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

        // Continue Watching
        item {
            Text(
                text = "Continue Watching",
                style = MaterialTheme.typography.titleLarge,
                color = palette.textPrimary,
            )
        }
        items(watching, key = { it.id }) { item ->
            ContinueWatchingRow(
                anime = item,
                onClick = { onSelectAnime(item.id) },
                onQuickAdvance = { onQuickAdvance(item.id) },
            )
        }

        // Picked For Tonight horizontal shelf
        item {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    text = "Picked For Tonight · Dynamic Atmospheres",
                    style = MaterialTheme.typography.titleLarge,
                    color = palette.textPrimary,
                )
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    items(catalog, key = { it.id }) { anime ->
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

@Composable
fun DiscoverScreen(
    catalog: List<AnimeEntry>,
    onSelectAnime: (String) -> Unit,
) {
    val palette = LocalLiquidPalette.current
    var timeframe by remember { mutableStateOf("24 Hours") }
    var genre by remember { mutableStateOf("All") }

    val filtered = remember(catalog, timeframe, genre) {
        catalog
            .filter { genre == "All" || it.genres.contains(genre) }
            .sortedBy {
                when (timeframe) {
                    "All Time" -> it.ratedRank
                    "This Week" -> -(it.score * 10).toInt()
                    else -> it.popularityRank
                }
            }
    }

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
                listOf("24 Hours", "This Week", "All Time").forEach { tf ->
                    LiquidChip(tf, timeframe == tf, { timeframe = tf })
                }
            }
        }

        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                listOf("All", "Dark Fantasy", "Sci-Fi", "Fantasy", "Drama").forEach { g ->
                    LiquidChip(g, genre == g, { genre = g })
                }
            }
        }

        items(filtered.chunked(2)) { pair ->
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

@Composable
fun SearchScreen(
    catalog: List<AnimeEntry>,
    onSelectAnime: (String) -> Unit,
) {
    val palette = LocalLiquidPalette.current
    var query by remember { mutableStateOf("") }
    var selectedAura by remember { mutableStateOf<AtmosphereKey?>(null) }

    val results = remember(catalog, query, selectedAura) {
        val q = query.trim().lowercase()
        catalog.filter { entry ->
            val qOk = q.isEmpty() ||
                entry.title.lowercase().contains(q) ||
                entry.studio.lowercase().contains(q) ||
                entry.genres.any { it.lowercase().contains(q) }
            val aOk = selectedAura == null || entry.atmosphereKey == selectedAura
            qOk && aOk
        }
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
                                text = "Search anime, studio, genre...",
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

@Composable
fun LibraryScreen(
    catalog: List<AnimeEntry>,
    history: List<WatchHistoryItem>,
    onSelectAnime: (String) -> Unit,
) {
    val palette = LocalLiquidPalette.current
    var segment by remember { mutableStateOf("All") }

    val items = remember(catalog, segment) {
        when (segment) {
            "Watching" -> catalog.filter { it.status == WatchStatus.WATCHING }
            "Plan" -> catalog.filter { it.status == WatchStatus.PLAN_TO_WATCH }
            "Completed" -> catalog.filter { it.status == WatchStatus.COMPLETED }
            else -> catalog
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
                    text = "PERSONAL COLLECTION",
                    style = MaterialTheme.typography.labelSmall,
                    color = palette.accentPrimary,
                )
                Text(
                    text = "My Watchlist & History",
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
                listOf("All", "Watching", "Plan", "Completed", "History").forEach { seg ->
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
                        Image(
                            painter = painterResource(id = h.artworkRes),
                            contentDescription = h.animeTitle,
                            contentScale = ContentScale.Crop,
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
    catalog: List<AnimeEntry>,
    settings: AppSettings,
    onUpdateSettings: (AppSettings) -> Unit,
    onResetDemo: () -> Unit,
) {
    val palette = LocalLiquidPalette.current
    val totalEpisodes = catalog.sumOf { it.watchedEpisodes }
    val completedCount = catalog.count { it.status == WatchStatus.COMPLETED }
    val meanScore = catalog.map { it.score }.average()
    val daysWatched = (totalEpisodes * 24.0) / 60.0 / 24.0

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "ANIME TELEMETRY & ENGINE",
                    style = MaterialTheme.typography.labelSmall,
                    color = palette.accentPrimary,
                )
                Text(
                    text = "Stats & Settings",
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
                    Button(
                        onClick = onResetDemo,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.accentContainer,
                            contentColor = palette.accentPrimary,
                        ),
                        shape = CircleShape,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Reset Watch Progress")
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
