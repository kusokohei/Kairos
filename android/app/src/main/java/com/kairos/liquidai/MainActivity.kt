package com.kairos.liquidai

import android.content.Intent
import android.net.Uri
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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kairos.liquidai.data.AnimeRepository
import com.kairos.liquidai.data.KairosApiClient
import com.kairos.liquidai.model.AnimeEntry
import com.kairos.liquidai.model.NavTab
import com.kairos.liquidai.model.NotificationItem
import com.kairos.liquidai.model.ProviderConnection
import com.kairos.liquidai.model.SyncConflict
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
import kotlinx.coroutines.launch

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
    val scope = rememberCoroutineScope()
    var settings by remember { mutableStateOf(AnimeRepository.loadSettings(context)) }

    var trending by remember { mutableStateOf<List<AnimeEntry>>(emptyList()) }
    var seasonal by remember { mutableStateOf<List<AnimeEntry>>(emptyList()) }
    var genres by remember { mutableStateOf<List<String>>(emptyList()) }
    var library by remember { mutableStateOf<List<AnimeEntry>>(emptyList()) }
    var history by remember { mutableStateOf<List<WatchHistoryItem>>(emptyList()) }
    var providers by remember { mutableStateOf<List<ProviderConnection>>(emptyList()) }
    var conflicts by remember { mutableStateOf<List<SyncConflict>>(emptyList()) }

    var homeLoading by remember { mutableStateOf(true) }
    var homeError by remember { mutableStateOf<String?>(null) }
    var syncStatusMsg by remember { mutableStateOf<String?>(null) }

    var selectedTab by remember { mutableStateOf(NavTab.HOME) }
    var selectedAnimeId by remember { mutableStateOf<String?>(null) }
    var selectedAnimeDetail by remember { mutableStateOf<AnimeEntry?>(null) }
    var showNotifs by remember { mutableStateOf(false) }

    suspend fun reloadAll() {
        homeLoading = true
        homeError = null
        runCatching {
            val home = KairosApiClient.fetchHomeFeed(settings.backendUrl)
            val lib = KairosApiClient.fetchLibrary(settings.backendUrl)
            val prov = KairosApiClient.fetchProviders(settings.backendUrl)
            trending = home.trending
            seasonal = home.seasonal
            genres = home.genres
            library = lib.items
            history = lib.history
            providers = prov.providers
            conflicts = prov.conflicts
        }.onFailure { err ->
            homeError = err.message ?: "Failed to connect to ${settings.backendUrl}"
        }
        homeLoading = false
    }

    LaunchedEffect(settings.backendUrl) {
        reloadAll()
    }

    LaunchedEffect(selectedAnimeId, settings.backendUrl) {
        val id = selectedAnimeId
        if (id == null) {
            selectedAnimeDetail = null
        } else {
            selectedAnimeDetail = (library + trending + seasonal).find { it.id == id }
            runCatching { KairosApiClient.fetchAnimeDetails(settings.backendUrl, id) }
                .onSuccess { selectedAnimeDetail = it }
        }
    }

    val notifications = remember(conflicts, trending) {
        val list = mutableListOf<NotificationItem>()
        conflicts.forEach { c ->
            list.add(
                NotificationItem(
                    id = "c_${c.id}",
                    animeId = c.animeId,
                    title = "Sync conflict: ${c.animeTitle}",
                    subtitle = "${c.provider.uppercase()} · Open Library to resolve",
                    artworkRes = R.drawable.crimson,
                    unread = true,
                ),
            )
        }
        trending.filter { !it.nextAiring.isNullOrBlank() }.take(4).forEach { a ->
            list.add(
                NotificationItem(
                    id = "a_${a.id}",
                    animeId = a.id,
                    title = "${a.title} · ${a.nextAiring}",
                    subtitle = "${a.studio} · ${a.season}",
                    artworkRes = a.artworkRes,
                    unread = true,
                ),
            )
        }
        list
    }

    KairosLiquidTheme(darkTheme = settings.darkTheme) {
        val palette = LocalLiquidPalette.current
        val selectedAnime = selectedAnimeDetail

        if (selectedAnime != null) {
            AnimeDetailScreen(
                anime = selectedAnime,
                dynamicAuraEnabled = settings.dynamicAura,
                expressiveMotion = settings.expressiveMotion,
                onBack = { selectedAnimeId = null },
                onUpdateEntry = { ep, st, rating, fav, notes ->
                    scope.launch {
                        runCatching {
                            val updated = KairosApiClient.upsertLibraryEntry(
                                baseUrl = settings.backendUrl,
                                animeId = selectedAnime.id,
                                status = st,
                                watchedEpisodes = ep,
                                personalRating = rating,
                                isFavourite = fav,
                                notes = notes,
                                autoPush = settings.autoSync,
                            )
                            selectedAnimeDetail = updated.copy(comments = selectedAnime.comments)
                            val lib = KairosApiClient.fetchLibrary(settings.backendUrl)
                            library = lib.items
                            history = lib.history
                        }
                    }
                },
                onToggleCustomList = { listName ->
                    scope.launch {
                        runCatching {
                            val updated = KairosApiClient.upsertLibraryEntry(
                                baseUrl = settings.backendUrl,
                                animeId = selectedAnime.id,
                                toggleCustomList = listName,
                                autoPush = settings.autoSync,
                            )
                            selectedAnimeDetail = updated.copy(comments = selectedAnime.comments)
                            library = KairosApiClient.fetchLibrary(settings.backendUrl).items
                        }
                    }
                },
                onAddComment = { text ->
                    scope.launch {
                        runCatching {
                            val cm = KairosApiClient.postComment(settings.backendUrl, selectedAnime.id, text)
                            selectedAnimeDetail = selectedAnime.copy(comments = listOf(cm) + selectedAnime.comments)
                        }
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
                            trending = trending,
                            seasonal = seasonal,
                            library = library,
                            loading = homeLoading,
                            error = homeError,
                            unreadCount = notifications.count { it.unread },
                            onRetry = { scope.launch { reloadAll() } },
                            onSelectAnime = { selectedAnimeId = it },
                            onQuickAdvance = { id ->
                                val target = (library + trending).find { it.id == id }
                                if (target != null) {
                                    val next = (target.watchedEpisodes + 1).coerceAtMost(target.totalEpisodes)
                                    val st = if (next >= target.totalEpisodes) WatchStatus.COMPLETED else WatchStatus.WATCHING
                                    scope.launch {
                                        runCatching {
                                            KairosApiClient.upsertLibraryEntry(
                                                baseUrl = settings.backendUrl,
                                                animeId = id,
                                                status = st,
                                                watchedEpisodes = next,
                                                autoPush = settings.autoSync,
                                            )
                                            val lib = KairosApiClient.fetchLibrary(settings.backendUrl)
                                            library = lib.items
                                            history = lib.history
                                        }
                                    }
                                }
                            },
                            onOpenNotifications = { showNotifs = true },
                        )
                        NavTab.ANIME -> DiscoverScreen(
                            backendUrl = settings.backendUrl,
                            initialCatalog = trending,
                            genres = genres,
                            onSelectAnime = { selectedAnimeId = it },
                        )
                        NavTab.SEARCH -> SearchScreen(
                            backendUrl = settings.backendUrl,
                            fallbackCatalog = trending,
                            onSelectAnime = { selectedAnimeId = it },
                        )
                        NavTab.LIBRARY -> LibraryScreen(
                            library = library,
                            history = history,
                            conflicts = conflicts,
                            onSelectAnime = { selectedAnimeId = it },
                            onResolveConflict = { conflictId, choice ->
                                scope.launch {
                                    runCatching {
                                        KairosApiClient.resolveConflict(settings.backendUrl, conflictId, choice)
                                        val lib = KairosApiClient.fetchLibrary(settings.backendUrl)
                                        val prov = KairosApiClient.fetchProviders(settings.backendUrl)
                                        library = lib.items
                                        history = lib.history
                                        conflicts = prov.conflicts
                                    }
                                }
                            },
                        )
                        NavTab.STATS -> StatsAndSettingsScreen(
                            library = library,
                            providers = providers,
                            settings = settings,
                            syncStatusMsg = syncStatusMsg,
                            onUpdateSettings = { next ->
                                settings = next
                                AnimeRepository.saveSettings(context, next)
                            },
                            onConnectOAuth = { provider ->
                                scope.launch {
                                    runCatching {
                                        val authUrl = KairosApiClient.getOAuthAuthorizeUrl(settings.backendUrl, provider)
                                        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(authUrl)))
                                    }.onFailure { syncStatusMsg = it.message }
                                }
                            },
                            onLoginKitsu = { user, pass ->
                                scope.launch {
                                    runCatching {
                                        KairosApiClient.loginKitsu(settings.backendUrl, user, pass)
                                        providers = KairosApiClient.fetchProviders(settings.backendUrl).providers
                                        syncStatusMsg = "Kitsu connected successfully."
                                    }.onFailure { syncStatusMsg = it.message }
                                }
                            },
                            onDisconnectProvider = { provider ->
                                scope.launch {
                                    runCatching {
                                        KairosApiClient.disconnectProvider(settings.backendUrl, provider)
                                        providers = KairosApiClient.fetchProviders(settings.backendUrl).providers
                                        syncStatusMsg = "Disconnected $provider."
                                    }.onFailure { syncStatusMsg = it.message }
                                }
                            },
                            onSyncAll = {
                                scope.launch {
                                    syncStatusMsg = "Syncing..."
                                    runCatching {
                                        KairosApiClient.syncAll(settings.backendUrl)
                                        val lib = KairosApiClient.fetchLibrary(settings.backendUrl)
                                        val prov = KairosApiClient.fetchProviders(settings.backendUrl)
                                        library = lib.items
                                        history = lib.history
                                        providers = prov.providers
                                        conflicts = prov.conflicts
                                        syncStatusMsg = "Sync completed."
                                    }.onFailure { syncStatusMsg = it.message }
                                }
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
                        if (notifications.isEmpty()) {
                            Text("No notifications yet.", color = LiquidTokens.Slate400)
                        } else {
                            notifications.forEach { n ->
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(LiquidTokens.Obsidian900, RoundedCornerShape(12.dp))
                                        .clickable {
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
