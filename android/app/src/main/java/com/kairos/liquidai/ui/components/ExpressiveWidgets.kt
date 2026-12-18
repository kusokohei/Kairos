package com.kairos.liquidai.ui.components

import androidx.annotation.DrawableRes
import androidx.compose.animation.animateColorAsState
import coil.compose.AsyncImage
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Leaderboard
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kairos.liquidai.model.AnimeEntry
import com.kairos.liquidai.model.DetailTab
import com.kairos.liquidai.model.NavTab
import com.kairos.liquidai.ui.theme.LiquidTokens
import com.kairos.liquidai.ui.theme.LocalLiquidPalette
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * M3 Expressive 12-lobe Scalloped Score Badge.
 */
@Composable
fun ScallopedScoreBadge(
    score: Double,
    accent: Color,
    size: Dp = 64.dp,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier.size(size),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val lobes = 12
            val cx = this.size.width / 2f
            val cy = this.size.height / 2f
            val outerR = this.size.minDimension * 0.46f
            val innerR = this.size.minDimension * 0.37f

            val path = Path()
            for (i in 0 until lobes * 2) {
                val r = if (i % 2 == 0) outerR else innerR
                val angle = (PI * i / lobes) - PI / 2
                val x = cx + (r * cos(angle)).toFloat()
                val y = cy + (r * sin(angle)).toFloat()
                if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
            }
            path.close()

            drawPath(path = path, color = Color(0xB80B101B))
            drawPath(
                path = path,
                color = accent,
                style = Stroke(width = 3.5.dp.toPx(), join = StrokeJoin.Round),
            )
        }
        Text(
            text = String.format("%.1f", score),
            color = LiquidTokens.Pearl50,
            fontFamily = FontFamily.Monospace,
            fontWeight = FontWeight.Bold,
            fontSize = (size.value * 0.27f).sp,
        )
    }
}

/**
 * M3 Expressive Wavy Episode Progress Bar.
 */
@Composable
fun WavyProgressCard(
    watched: Int,
    total: Int,
    accent: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val palette = LocalLiquidPalette.current
    val progress by animateFloatAsState(
        targetValue = if (total > 0) (watched.toFloat() / total).coerceIn(0f, 1f) else 0f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
        label = "wavy_progress",
    )

    LiquidGlassSurface(
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        level = LiquidGlassLevel.FROSTED,
        shape = RoundedCornerShape(22.dp),
        accentRim = accent,
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Watching progress",
                    style = MaterialTheme.typography.titleMedium,
                    color = palette.textPrimary,
                )
                Text(
                    text = "$watched / $total EP",
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp,
                    color = accent,
                )
            }

            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(22.dp),
            ) {
                val midY = size.height / 2f
                drawLine(
                    color = Color.White.copy(alpha = 0.16f),
                    start = Offset(0f, midY),
                    end = Offset(size.width, midY),
                    strokeWidth = 3.5.dp.toPx(),
                    cap = StrokeCap.Round,
                )

                if (progress > 0f) {
                    val activeW = (size.width * progress).coerceAtLeast(12f)
                    val path = Path()
                    val step = 6f
                    var x = 0f
                    while (x <= activeW) {
                        val y = midY + sin(x * 0.09f) * 3.5.dp.toPx()
                        if (x == 0f) path.moveTo(x, y) else path.lineTo(x, y)
                        x += step
                    }
                    drawPath(
                        path = path,
                        color = accent,
                        style = Stroke(width = 3.6.dp.toPx(), cap = StrokeCap.Round),
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    text = if (watched >= total) "Completed" else "${total - watched} episodes remaining",
                    style = MaterialTheme.typography.bodyMedium,
                    color = palette.textMuted,
                )
                Text(
                    text = "Tap to update",
                    style = MaterialTheme.typography.labelLarge,
                    color = accent,
                )
            }
        }
    }
}

@Composable
fun LiquidChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    accent: Color = LocalLiquidPalette.current.accentPrimary,
) {
    val palette = LocalLiquidPalette.current
    val bg by animateColorAsState(
        targetValue = if (selected) accent.copy(alpha = 0.22f) else palette.glassClear,
        label = "chip_bg",
    )
    val border = if (selected) accent else palette.glassBorder
    Box(
        modifier = Modifier
            .clip(CircleShape)
            .background(bg)
            .border(1.dp, border, CircleShape)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 8.dp),
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge,
            color = if (selected) accent else palette.textSecondary,
        )
    }
}

@Composable
fun AnimeArtworkImage(
    url: String?,
    @DrawableRes fallbackRes: Int,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
) {
    if (!url.isNullOrBlank() && url.startsWith("http")) {
        AsyncImage(
            model = url,
            contentDescription = contentDescription,
            placeholder = painterResource(id = fallbackRes),
            error = painterResource(id = fallbackRes),
            contentScale = contentScale,
            modifier = modifier,
        )
    } else {
        Image(
            painter = painterResource(id = fallbackRes),
            contentDescription = contentDescription,
            contentScale = contentScale,
            modifier = modifier,
        )
    }
}

@Composable
fun AnimePosterCard(
    anime: AnimeEntry,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val palette = LocalLiquidPalette.current
    Column(
        modifier = modifier
            .clickable(onClick = onClick),
        verticalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(0.72f)
                .clip(RoundedCornerShape(20.dp))
                .border(1.dp, palette.glassBorder, RoundedCornerShape(20.dp)),
        ) {
            AnimeArtworkImage(
                url = anime.artworkUrl,
                fallbackRes = anime.artworkRes,
                contentDescription = anime.title,
                modifier = Modifier.fillMaxSize(),
            )
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(8.dp)
                    .clip(CircleShape)
                    .background(Color(0xB806080E))
                    .border(1.dp, palette.glassBorder, CircleShape)
                    .padding(horizontal = 8.dp, vertical = 4.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(3.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Star,
                        contentDescription = null,
                        tint = LiquidTokens.Amber300,
                        modifier = Modifier.size(11.dp),
                    )
                    Text(
                        text = String.format("%.1f", anime.score),
                        color = LiquidTokens.Amber300,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }
        Text(
            text = anime.title,
            style = MaterialTheme.typography.titleMedium,
            color = palette.textPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            text = "EP ${anime.watchedEpisodes.toString().padStart(2, '0')} / ${anime.totalEpisodes} · ${anime.genres.firstOrNull().orEmpty()}",
            style = MaterialTheme.typography.bodyMedium,
            color = palette.textMuted,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun ContinueWatchingRow(
    anime: AnimeEntry,
    onClick: () -> Unit,
    onQuickAdvance: () -> Unit,
) {
    val palette = LocalLiquidPalette.current
    val pct = if (anime.totalEpisodes > 0) anime.watchedEpisodes.toFloat() / anime.totalEpisodes else 0f

    LiquidGlassSurface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        level = LiquidGlassLevel.FROSTED,
        shape = RoundedCornerShape(18.dp),
    ) {
        Row(
            modifier = Modifier.padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            AnimeArtworkImage(
                url = anime.artworkUrl,
                fallbackRes = anime.artworkRes,
                contentDescription = anime.title,
                modifier = Modifier
                    .size(56.dp, 62.dp)
                    .clip(RoundedCornerShape(12.dp)),
            )
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                Text(
                    text = anime.title,
                    style = MaterialTheme.typography.titleMedium,
                    color = palette.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = "EP ${anime.watchedEpisodes.toString().padStart(2, '0')} / ${anime.totalEpisodes} · ${anime.nextAiring ?: anime.airingStatus}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = palette.textMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(4.dp)
                        .clip(CircleShape)
                        .background(palette.bgSurfaceHigh),
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth(pct.coerceIn(0f, 1f))
                            .height(4.dp)
                            .clip(CircleShape)
                            .background(palette.accentPrimary),
                    )
                }
            }
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(palette.accentContainer)
                    .border(1.dp, palette.accentPrimary.copy(alpha = 0.5f), CircleShape)
                    .clickable(onClick = onQuickAdvance),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.PlayArrow,
                    contentDescription = "Advance +1 EP",
                    tint = palette.accentPrimary,
                    modifier = Modifier.size(20.dp),
                )
            }
        }
    }
}

@Composable
fun FloatingLiquidDock(
    selectedTab: NavTab,
    onSelect: (NavTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    val palette = LocalLiquidPalette.current
    LiquidGlassSurface(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 12.dp)
            .height(68.dp),
        level = LiquidGlassLevel.DENSE,
        shape = CircleShape,
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NavTab.entries.forEach { tab ->
                val active = tab == selectedTab
                val icon = when (tab) {
                    NavTab.HOME -> Icons.Rounded.Home
                    NavTab.ANIME -> Icons.Rounded.Explore
                    NavTab.SEARCH -> Icons.Rounded.Search
                    NavTab.LIBRARY -> Icons.Rounded.Bookmark
                    NavTab.STATS -> Icons.Rounded.Leaderboard
                }
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .height(54.dp)
                        .clip(CircleShape)
                        .background(if (active) palette.accentContainer else Color.Transparent)
                        .then(
                            if (active) Modifier.border(1.dp, palette.accentPrimary.copy(alpha = 0.6f), CircleShape)
                            else Modifier,
                        )
                        .clickable { onSelect(tab) },
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = tab.label,
                        tint = if (active) palette.accentPrimary else palette.textMuted,
                        modifier = Modifier.size(19.dp),
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = tab.label,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (active) palette.accentPrimary else palette.textMuted,
                    )
                }
            }
        }
    }
}

@Composable
fun DetailFloatingSwitcher(
    selectedTab: DetailTab,
    accent: Color,
    onSelect: (DetailTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    val palette = LocalLiquidPalette.current
    LiquidGlassSurface(
        modifier = modifier.padding(bottom = 14.dp),
        level = LiquidGlassLevel.DENSE,
        shape = CircleShape,
        accentRim = accent,
    ) {
        Row(
            modifier = Modifier.padding(6.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            DetailTab.entries.forEach { tab ->
                val active = tab == selectedTab
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (active) accent else Color.Transparent)
                        .clickable { onSelect(tab) }
                        .padding(horizontal = 16.dp, vertical = 9.dp),
                ) {
                    Text(
                        text = tab.label,
                        style = MaterialTheme.typography.labelLarge,
                        color = if (active) LiquidTokens.Obsidian950 else palette.textSecondary,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }
    }
}
