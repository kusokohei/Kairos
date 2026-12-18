package com.kairos.liquidai.ui.screens

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.runtime.LaunchedEffect
import com.kairos.liquidai.ui.components.AnimeArtworkImage
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.BookmarkAdd
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kairos.liquidai.model.AnimeEntry
import com.kairos.liquidai.model.DetailTab
import com.kairos.liquidai.model.WatchStatus
import com.kairos.liquidai.ui.components.DetailFloatingSwitcher
import com.kairos.liquidai.ui.components.LiquidChip
import com.kairos.liquidai.ui.components.LiquidGlassLevel
import com.kairos.liquidai.ui.components.LiquidGlassSurface
import com.kairos.liquidai.ui.components.OrganicLiquidAura
import com.kairos.liquidai.ui.components.ScallopedScoreBadge
import com.kairos.liquidai.ui.components.WavyProgressCard
import com.kairos.liquidai.ui.theme.ArtworkColorExtractor
import com.kairos.liquidai.ui.theme.LiquidTokens
import com.kairos.liquidai.ui.theme.LocalLiquidPalette

@Composable
fun AnimeDetailScreen(
    anime: AnimeEntry,
    dynamicAuraEnabled: Boolean,
    expressiveMotion: Boolean,
    onBack: () -> Unit,
    onUpdateEntry: (Int, WatchStatus, Double?, Boolean?, String?) -> Unit,
    onToggleCustomList: (String) -> Unit,
    onAddComment: (String) -> Unit,
) {
    val context = LocalContext.current
    val palette = LocalLiquidPalette.current

    var extracted by remember(anime.id) {
        mutableStateOf(ArtworkColorExtractor.extractFromDrawable(context, anime.artworkRes, anime.atmosphereKey))
    }
    LaunchedEffect(anime.id, anime.artworkUrl) {
        extracted = ArtworkColorExtractor.extractFromUrlOrDrawable(
            context = context,
            imageUrl = anime.artworkUrl,
            fallbackResId = anime.artworkRes,
            fallbackKey = anime.atmosphereKey,
        )
    }

    val animatedBg by animateColorAsState(
        targetValue = if (dynamicAuraEnabled) extracted.ambientBg else palette.bgCanvas,
        animationSpec = spring(stiffness = Spring.StiffnessLow),
        label = "detail_bg",
    )
    val animatedAccent by animateColorAsState(
        targetValue = if (dynamicAuraEnabled) extracted.accent else palette.accentPrimary,
        animationSpec = spring(stiffness = Spring.StiffnessLow),
        label = "detail_accent",
    )

    var detailTab by remember { mutableStateOf(DetailTab.INFO) }
    var showProgressDialog by remember { mutableStateOf(false) }
    var commentText by remember { mutableStateOf("") }
    val nextEp = (anime.watchedEpisodes + 1).coerceAtMost(anime.totalEpisodes)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(animatedBg),
    ) {
        // Blurred Artwork Backdrop (Wide Banner when available) + Atmospheric Scrim
        AnimeArtworkImage(
            url = anime.bannerUrl ?: anime.artworkUrl,
            fallbackRes = anime.artworkRes,
            contentDescription = null,
            modifier = Modifier
                .fillMaxWidth()
                .height(380.dp)
                .blur(20.dp),
        )
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(400.dp)
                .background(
                    Brush.verticalGradient(
                        listOf(Color(0x3306080E), animatedBg),
                    ),
                ),
        )

        OrganicLiquidAura(
            primaryGlow = animatedAccent,
            secondaryGlow = extracted.secondaryRim,
            animate = expressiveMotion,
        )

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 42.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // Top Floating Navigation Controls
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    LiquidGlassSurface(
                        modifier = Modifier
                            .size(42.dp)
                            .clickable(onClick = onBack),
                        level = LiquidGlassLevel.CLEAR,
                        shape = CircleShape,
                        accentRim = animatedAccent,
                    ) {
                        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back", tint = LiquidTokens.Pearl50)
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        LiquidGlassSurface(
                            modifier = Modifier
                                .size(42.dp)
                                .clickable {
                                    onUpdateEntry(
                                        anime.watchedEpisodes,
                                        anime.status,
                                        anime.personalRating,
                                        !anime.isFavourite,
                                        anime.notes,
                                    )
                                },
                            level = LiquidGlassLevel.CLEAR,
                            shape = CircleShape,
                            accentRim = if (anime.isFavourite) LiquidTokens.Crimson400 else animatedAccent,
                        ) {
                            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = if (anime.isFavourite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                    contentDescription = "Favourite",
                                    tint = if (anime.isFavourite) LiquidTokens.Crimson400 else LiquidTokens.Pearl50,
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                        }

                        LiquidGlassSurface(
                            modifier = Modifier
                                .size(42.dp)
                                .clickable { showProgressDialog = true },
                            level = LiquidGlassLevel.CLEAR,
                            shape = CircleShape,
                            accentRim = animatedAccent,
                        ) {
                            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                Icon(Icons.Rounded.Edit, "Update Progress", tint = LiquidTokens.Pearl50, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }
            }

            // Poster + Title + Studio Pills + Scalloped Score
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalAlignment = Alignment.Bottom,
                ) {
                    AnimeArtworkImage(
                        url = anime.artworkUrl,
                        fallbackRes = anime.artworkRes,
                        contentDescription = anime.title,
                        modifier = Modifier
                            .size(116.dp, 166.dp)
                            .clip(RoundedCornerShape(20.dp))
                            .border(1.5.dp, animatedAccent, RoundedCornerShape(20.dp)),
                    )
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            LiquidChip(anime.studio, true, {}, animatedAccent)
                            LiquidChip(anime.airingStatus, false, {}, animatedAccent)
                        }
                        Text(
                            text = anime.title,
                            style = MaterialTheme.typography.headlineLarge,
                            color = LiquidTokens.Pearl50,
                        )
                        Text(
                            text = anime.nativeTitle,
                            style = MaterialTheme.typography.bodyMedium,
                            color = LiquidTokens.Slate300,
                        )
                    }
                    ScallopedScoreBadge(score = anime.score, accent = animatedAccent, size = 62.dp)
                }
            }

            // Action Buttons
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Button(
                        onClick = { showProgressDialog = true },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = animatedAccent,
                            contentColor = LiquidTokens.Obsidian950,
                        ),
                        shape = CircleShape,
                        modifier = Modifier.weight(1f),
                    ) {
                        Icon(Icons.Rounded.CheckCircle, null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = if (anime.inLibrary) anime.status.label.uppercase() else "ADD TO LIBRARY",
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                        )
                    }

                    LiquidGlassSurface(
                        modifier = Modifier
                            .weight(1f)
                            .height(42.dp)
                            .clickable { onToggleCustomList("Priority") },
                        level = LiquidGlassLevel.FROSTED,
                        shape = CircleShape,
                        accentRim = animatedAccent,
                    ) {
                        Row(
                            modifier = Modifier.fillMaxSize(),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(Icons.Rounded.BookmarkAdd, null, tint = animatedAccent, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = if (anime.customLists.contains("Priority")) "In Priority" else "Custom List",
                                style = MaterialTheme.typography.labelLarge,
                                color = LiquidTokens.Pearl50,
                            )
                        }
                    }
                }
            }

            // Live Extracted Palette Strip
            item {
                LiquidGlassSurface(
                    modifier = Modifier.fillMaxWidth(),
                    level = LiquidGlassLevel.CLEAR,
                    shape = RoundedCornerShape(18.dp),
                    accentRim = animatedAccent,
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Artwork Extracted Aura",
                            style = MaterialTheme.typography.labelLarge,
                            color = LiquidTokens.Pearl50,
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            extracted.swatches.forEach { (_, col) ->
                                Box(
                                    modifier = Modifier
                                        .size(16.dp)
                                        .clip(CircleShape)
                                        .background(col)
                                        .border(1.dp, Color.White.copy(alpha = 0.5f), CircleShape),
                                )
                            }
                        }
                    }
                }
            }

            when (detailTab) {
                DetailTab.INFO -> {
                    item {
                        WavyProgressCard(
                            watched = anime.watchedEpisodes,
                            total = anime.totalEpisodes,
                            accent = animatedAccent,
                            onClick = { showProgressDialog = true },
                        )
                    }
                    item {
                        LiquidGlassSurface(
                            modifier = Modifier.fillMaxWidth(),
                            level = LiquidGlassLevel.FROSTED,
                            shape = RoundedCornerShape(22.dp),
                            accentRim = animatedAccent,
                        ) {
                            Column(
                                modifier = Modifier.padding(18.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Text("SYNOPSIS", style = MaterialTheme.typography.labelSmall, color = animatedAccent)
                                Text(anime.synopsis, style = MaterialTheme.typography.bodyLarge, color = LiquidTokens.Slate300)
                                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    TelemetryChip("RATED", "#${anime.ratedRank} All Time", animatedAccent, Modifier.weight(1f))
                                    TelemetryChip("POPULAR", "#${anime.popularityRank} All Time", LiquidTokens.Amber300, Modifier.weight(1f))
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    TelemetryChip("SEASON", anime.season, LiquidTokens.Pearl50, Modifier.weight(1f))
                                    TelemetryChip("SOURCE", anime.source, LiquidTokens.Pearl50, Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }

                DetailTab.EPISODES -> {
                    items(anime.episodes, key = { it.number }) { ep ->
                        val watched = ep.number <= anime.watchedEpisodes
                        LiquidGlassSurface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onUpdateEntry(
                                        ep.number,
                                        if (ep.number >= anime.totalEpisodes) WatchStatus.COMPLETED else WatchStatus.WATCHING,
                                        anime.personalRating,
                                        anime.isFavourite,
                                        anime.notes,
                                    )
                                },
                            level = LiquidGlassLevel.FROSTED,
                            shape = RoundedCornerShape(18.dp),
                            accentRim = if (watched) animatedAccent else null,
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "EP ${ep.number.toString().padStart(2, '0')} · ${ep.title}",
                                        style = MaterialTheme.typography.titleMedium,
                                        color = LiquidTokens.Pearl50,
                                    )
                                    Text(
                                        text = ep.synopsis,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = LiquidTokens.Slate400,
                                    )
                                }
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = if (watched) "✓" else ep.duration,
                                    fontFamily = FontFamily.Monospace,
                                    color = if (watched) animatedAccent else LiquidTokens.Slate300,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }
                    }
                }

                DetailTab.WATCH -> {
                    item {
                        LiquidGlassSurface(
                            modifier = Modifier.fillMaxWidth(),
                            level = LiquidGlassLevel.DENSE,
                            shape = RoundedCornerShape(24.dp),
                            accentRim = animatedAccent,
                        ) {
                            Column(
                                modifier = Modifier.padding(20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                Text("LIQUID STREAM STAGE · EP ${nextEp.toString().padStart(2, '0')}", style = MaterialTheme.typography.labelSmall, color = animatedAccent)
                                Text(anime.title, style = MaterialTheme.typography.headlineMedium, color = LiquidTokens.Pearl50)
                                Button(
                                    onClick = {
                                        onUpdateEntry(
                                            nextEp,
                                            if (nextEp >= anime.totalEpisodes) WatchStatus.COMPLETED else WatchStatus.WATCHING,
                                            anime.personalRating,
                                            anime.isFavourite,
                                            anime.notes,
                                        )
                                    },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = animatedAccent,
                                        contentColor = LiquidTokens.Obsidian950,
                                    ),
                                    shape = CircleShape,
                                ) {
                                    Icon(Icons.Rounded.PlayArrow, null)
                                    Spacer(Modifier.width(6.dp))
                                    Text("Complete & Sync Ep $nextEp")
                                }
                            }
                        }
                    }
                }

                DetailTab.COMMENTS -> {
                    item {
                        LiquidGlassSurface(
                            modifier = Modifier.fillMaxWidth(),
                            level = LiquidGlassLevel.FROSTED,
                            shape = CircleShape,
                            accentRim = animatedAccent,
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Box(modifier = Modifier.weight(1f)) {
                                    if (commentText.isEmpty()) {
                                        Text("Add a reaction or note...", color = LiquidTokens.Slate400)
                                    }
                                    BasicTextField(
                                        value = commentText,
                                        onValueChange = { commentText = it },
                                        textStyle = TextStyle(color = LiquidTokens.Pearl50, fontSize = 14.sp),
                                        cursorBrush = SolidColor(animatedAccent),
                                        modifier = Modifier.fillMaxWidth(),
                                    )
                                }
                                Icon(
                                    imageVector = Icons.AutoMirrored.Rounded.Send,
                                    contentDescription = "Send",
                                    tint = animatedAccent,
                                    modifier = Modifier.clickable {
                                        if (commentText.isNotBlank()) {
                                            onAddComment(commentText.trim())
                                            commentText = ""
                                        }
                                    },
                                )
                            }
                        }
                    }
                    items(anime.comments, key = { it.id }) { cm ->
                        LiquidGlassSurface(
                            modifier = Modifier.fillMaxWidth(),
                            level = LiquidGlassLevel.CLEAR,
                            shape = RoundedCornerShape(18.dp),
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Text(cm.author, color = animatedAccent, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                    Text(cm.timestamp, color = LiquidTokens.Slate400, fontSize = 11.sp)
                                }
                                Text(cm.text, color = LiquidTokens.Pearl50, fontSize = 13.sp)
                            }
                        }
                    }
                }
            }
        }

        DetailFloatingSwitcher(
            selectedTab = detailTab,
            accent = animatedAccent,
            onSelect = { detailTab = it },
            modifier = Modifier.align(Alignment.BottomCenter),
        )
    }

    if (showProgressDialog) {
        var sliderEp by remember(anime.id) { mutableFloatStateOf(anime.watchedEpisodes.toFloat()) }
        var draftStatus by remember(anime.id) { mutableStateOf(anime.status) }
        var sliderRating by remember(anime.id) { mutableFloatStateOf((anime.personalRating ?: 0.0).toFloat()) }
        var draftNotes by remember(anime.id) { mutableStateOf(anime.notes) }

        AlertDialog(
            onDismissRequest = { showProgressDialog = false },
            containerColor = LiquidTokens.Obsidian800,
            title = { Text("Update Tracking Entry", color = LiquidTokens.Pearl50) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = "${anime.title} — ${sliderEp.toInt()} / ${anime.totalEpisodes} EP",
                        color = animatedAccent,
                        fontFamily = FontFamily.Monospace,
                    )
                    Slider(
                        value = sliderEp,
                        onValueChange = { sliderEp = it },
                        valueRange = 0f..anime.totalEpisodes.toFloat(),
                    )
                    Text(
                        text = "Personal Rating: ${if (sliderRating > 0f) String.format("%.1f", sliderRating) else "Unrated"}",
                        color = LiquidTokens.Amber300,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                    )
                    Slider(
                        value = sliderRating,
                        onValueChange = { sliderRating = it },
                        valueRange = 0f..10f,
                        steps = 19,
                    )
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        WatchStatus.entries.forEach { st ->
                            LiquidChip(
                                label = st.label,
                                selected = draftStatus == st,
                                onClick = {
                                    draftStatus = st
                                    if (st == WatchStatus.COMPLETED) sliderEp = anime.totalEpisodes.toFloat()
                                },
                                accent = animatedAccent,
                            )
                        }
                    }
                    LiquidGlassSurface(
                        modifier = Modifier.fillMaxWidth(),
                        level = LiquidGlassLevel.CLEAR,
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Box(modifier = Modifier.padding(10.dp)) {
                            if (draftNotes.isEmpty()) {
                                Text("Personal notes...", color = LiquidTokens.Slate400, fontSize = 12.sp)
                            }
                            BasicTextField(
                                value = draftNotes,
                                onValueChange = { draftNotes = it },
                                textStyle = TextStyle(color = LiquidTokens.Pearl50, fontSize = 12.sp),
                                cursorBrush = SolidColor(animatedAccent),
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val ratingVal = if (sliderRating > 0f) (sliderRating * 2).toInt() / 2.0 else null
                        onUpdateEntry(sliderEp.toInt(), draftStatus, ratingVal, anime.isFavourite, draftNotes)
                        showProgressDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = animatedAccent,
                        contentColor = LiquidTokens.Obsidian950,
                    ),
                ) {
                    Text("Save")
                }
            },
            dismissButton = {
                TextButton(onClick = { showProgressDialog = false }) {
                    Text("Cancel", color = LiquidTokens.Slate300)
                }
            },
        )
    }
}

@Composable
private fun TelemetryChip(
    label: String,
    value: String,
    valueColor: Color,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(Color.White.copy(alpha = 0.05f))
            .border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(14.dp))
            .padding(10.dp),
    ) {
        Text(label, fontSize = 10.sp, color = LiquidTokens.Slate400, fontWeight = FontWeight.Bold)
        Text(value, fontSize = 13.sp, color = valueColor, fontWeight = FontWeight.Bold)
    }
}
