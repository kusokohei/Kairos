package com.kairos.liquidai.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.kairos.liquidai.ui.theme.LocalLiquidPalette

enum class LiquidGlassLevel {
    CLEAR,
    FROSTED,
    DENSE,
}

@Composable
fun LiquidGlassSurface(
    modifier: Modifier = Modifier,
    level: LiquidGlassLevel = LiquidGlassLevel.FROSTED,
    shape: Shape = RoundedCornerShape(24.dp),
    accentRim: Color? = null,
    content: @Composable BoxScope.() -> Unit,
) {
    val palette = LocalLiquidPalette.current
    val baseFill = when (level) {
        LiquidGlassLevel.CLEAR -> palette.glassClear
        LiquidGlassLevel.FROSTED -> palette.glassFrosted
        LiquidGlassLevel.DENSE -> palette.glassDense
    }
    val topSheen = if (palette.isDark) {
        Color.White.copy(alpha = when (level) {
            LiquidGlassLevel.CLEAR -> 0.08f
            LiquidGlassLevel.FROSTED -> 0.12f
            LiquidGlassLevel.DENSE -> 0.16f
        })
    } else {
        Color.White.copy(alpha = 0.72f)
    }

    val borderStroke = BorderStroke(
        width = 1.dp,
        brush = Brush.verticalGradient(
            colors = listOf(
                accentRim?.copy(alpha = 0.55f) ?: palette.glassHighlight,
                palette.glassBorder,
            ),
        ),
    )

    Box(
        modifier = modifier
            .clip(shape)
            .background(
                brush = Brush.verticalGradient(
                    colors = listOf(topSheen, baseFill, baseFill.copy(alpha = (baseFill.alpha * 0.92f))),
                ),
            )
            .border(borderStroke, shape),
        content = content,
    )
}

/**
 * Organic morphing liquid light blobs providing soft ambient illumination
 * behind Liquid Glass surfaces without visual clutter.
 */
@Composable
fun OrganicLiquidAura(
    primaryGlow: Color,
    secondaryGlow: Color,
    animate: Boolean = true,
    modifier: Modifier = Modifier,
) {
    val transition = rememberInfiniteTransition(label = "liquid_blob_motion")
    val drift by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 12000, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "blob_drift",
    )

    val phase = if (animate) drift else 0.35f

    Canvas(modifier = modifier.fillMaxSize()) {
        val w = size.width
        val h = size.height

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(primaryGlow.copy(alpha = 0.28f), Color.Transparent),
                center = Offset(w * (0.78f - phase * 0.12f), h * (0.14f + phase * 0.06f)),
                radius = w * 0.75f,
            ),
            center = Offset(w * (0.78f - phase * 0.12f), h * (0.14f + phase * 0.06f)),
            radius = w * 0.75f,
        )

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(secondaryGlow.copy(alpha = 0.18f), Color.Transparent),
                center = Offset(w * (0.18f + phase * 0.1f), h * (0.82f - phase * 0.08f)),
                radius = w * 0.65f,
            ),
            center = Offset(w * (0.18f + phase * 0.1f), h * (0.82f - phase * 0.08f)),
            radius = w * 0.65f,
        )

        // Subtle organic liquid ribbon
        val path = Path().apply {
            moveTo(0f, h * 0.38f)
            cubicTo(
                w * 0.33f,
                h * (0.30f + phase * 0.08f),
                w * 0.66f,
                h * (0.46f - phase * 0.08f),
                w,
                h * 0.34f,
            )
            lineTo(w, h * 0.36f)
            lineTo(0f, h * 0.40f)
            close()
        }
        drawPath(path, color = primaryGlow.copy(alpha = 0.035f))
    }
}
