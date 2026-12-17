package com.kairos.liquidai

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kairos.liquidai.data.AnimeRepository
import com.kairos.liquidai.model.CommentItem
import com.kairos.liquidai.model.NavTab
import com.kairos.liquidai.model.WatchHistoryItem
import com.kairos.liquidai.model.WatchStatus
import com.kairos.liquidai.ui.components.FloatingLiquidDock
import com.kairos.liquidai.ui.components.OrganicLiquidAura
import com.kairos.liquidai.ui.screens.AnimeDetailScreen
import com.kairos.liquidai.ui.screens.DiscoverScreen
import com.kairos.liquidai.ui.screens.HomeScreen
import com.kairos.liquidai.ui.screens.LibraryScreen
import com.kairos.liquidai.ui.screens.SearchScreen
import com.kairos.liquidai.ui.screens.StatsAndSettingsScreen
import com.kairos.liquidai.ui.theme.KairosLiquidTheme
import com.kairos.liquidai.ui.theme.LiquidTokens
import com.kairos.liquidai.ui.theme.LocalLiquidPalette

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            KairosApp()
        }
    }
}

@Composable
fun KairosApp() {
    val context = LocalContext.current
    var catalog by remember { mutableStateOf(AnimeRepository.loadCatalog(context)) }
    var history by remember { mutableStateOf(AnimeRepository.initialHistory()) }
    var notifications by remember { mutableStateOf(AnimeRepository.initialNotifications()) }
    var settings by remember { mutableStateOf(AnimeRepository.loadSettings(context)) }
    var selectedTab by remember { mutableStateOf(NavTab.HOME) }
    var selectedAnimeId by remember { mutableStateOf<String?>(null) }
    var showNotifs by remember { mutableStateOf(false) }

    KairosLiquidTheme(darkTheme = settings.darkTheme) {
        val palette = LocalLiquidPalette.current
        val selectedAnime = catalog.find { it.id == selectedAnimeId }

        fun updateAnimeProgress(animeId: String, watched: Int, status: WatchStatus) {
            catalog = catalog.map { entry ->
                if (entry.id != animeId) entry
                else {
                    val clamped = watched.coerceIn(0, entry.totalEpisodes)
                    val finalStatus = if (clamped >= entry.totalEpisodes) WatchStatus.COMPLETED else status
                    AnimeRepository.saveProgress(context, animeId, clamped, finalStatus)
                    entry.copy(watchedEpisodes = clamped, status = finalStatus)
                }
            }
            catalog.find { it.id == animeId }?.let { target ->
                history = listOf(
                    WatchHistoryItem(
                        id = "h_${System.currentTimeMillis()}",
                        animeId = animeId,
                        animeTitle = target.title,
                        artworkRes = target.artworkRes,
                        timestamp = "JUST NOW",
                        action = "Updated Ep ${watched.toString().padStart(2, '0')} · ${target.title}",
                        detail = "Synced to AniList & MAL",
                    ),
                ) + history.take(12)
            }
        }

        if (selectedAnime != null) {
            AnimeDetailScreen(
                anime = selectedAnime,
                dynamicAuraEnabled = settings.dynamicAura,
                expressiveMotion = settings.expressiveMotion,
                onBack = { selectedAnimeId = null },
                onUpdateProgress = { ep, st -> updateAnimeProgress(selectedAnime.id, ep, st) },
                onToggleCustomList = { listName ->
                    catalog = catalog.map { entry ->
                        if (entry.id != selectedAnime.id) entry
                        else {
                            val next = if (entry.customLists.contains(listName)) {
                                entry.customLists - listName
                            } else {
                                entry.customLists + listName
                            }
                            entry.copy(customLists = next)
                        }
                    }
                },
                onAddComment = { text ->
                    catalog = catalog.map { entry ->
                        if (entry.id != selectedAnime.id) entry
                        else entry.copy(
                            comments = listOf(
                                CommentItem("cm_${System.currentTimeMillis()}", "Akira_Dev", "Just now", text, 1),
                            ) + entry.comments,
                        )
                    }
                },
            )
        } else {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(palette.bgCanvas)
                    .statusBarsPadding(),
            ) {
                OrganicLiquidAura(
                    primaryGlow = palette.accentPrimary,
                    secondaryGlow = LiquidTokens.Crimson400,
                    animate = settings.expressiveMotion,
                )

                Crossfade(targetState = selectedTab, label = "tab_crossfade") { tab ->
                    when (tab) {
                        NavTab.HOME -> HomeScreen(
                            catalog = catalog,
                            unreadCount = notifications.count { it.unread },
                            onSelectAnime = { selectedAnimeId = it },
                            onQuickAdvance = { id ->
                                val target = catalog.find { it.id == id }
                                if (target != null) {
                                    val next = (target.watchedEpisodes + 1).coerceAtMost(target.totalEpisodes)
                                    updateAnimeProgress(
                                        id,
                                        next,
                                        if (next >= target.totalEpisodes) WatchStatus.COMPLETED else WatchStatus.WATCHING,
                                    )
                                }
                            },
                            onOpenNotifications = { showNotifs = true },
                        )
                        NavTab.ANIME -> DiscoverScreen(
                            catalog = catalog,
                            onSelectAnime = { selectedAnimeId = it },
                        )
                        NavTab.SEARCH -> SearchScreen(
                            catalog = catalog,
                            onSelectAnime = { selectedAnimeId = it },
                        )
                        NavTab.LIBRARY -> LibraryScreen(
                            catalog = catalog,
                            history = history,
                            onSelectAnime = { selectedAnimeId = it },
                        )
                        NavTab.STATS -> StatsAndSettingsScreen(
                            catalog = catalog,
                            settings = settings,
                            onUpdateSettings = { next ->
                                settings = next
                                AnimeRepository.saveSettings(context, next)
                            },
                            onResetDemo = {
                                AnimeRepository.resetAll(context)
                                catalog = AnimeRepository.initialCatalog()
                                history = AnimeRepository.initialHistory()
                                settings = AnimeRepository.loadSettings(context)
                            },
                        )
                    }
                }

                FloatingLiquidDock(
                    selectedTab = selectedTab,
                    onSelect = { selectedTab = it },
                    modifier = Modifier.align(Alignment.BottomCenter),
                )
            }
        }

        if (showNotifs) {
            AlertDialog(
                onDismissRequest = { showNotifs = false },
                containerColor = LiquidTokens.Obsidian800,
                title = { Text("Notifications", color = LiquidTokens.Pearl50) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        notifications.forEach { n ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(LiquidTokens.Obsidian900, RoundedCornerShape(12.dp))
                                    .clickable {
                                        notifications = notifications.map {
                                            if (it.id == n.id) it.copy(unread = false) else it
                                        }
                                        selectedAnimeId = n.animeId
                                        showNotifs = false
                                    }
                                    .padding(10.dp),
                            ) {
                                Text(n.title, color = LiquidTokens.Pearl50, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                Text(n.subtitle, color = LiquidTokens.Slate400, fontSize = 11.sp)
                            }
                        }
                    }
                },
                confirmButton = {
                    TextButton(onClick = { showNotifs = false }) {
                        Text("Close", color = palette.accentPrimary)
                    }
                },
            )
        }
    }
}
