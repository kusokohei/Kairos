package com.kairos.liquidai.ui.theme

import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.MaterialExpressiveTheme
import androidx.compose.material3.MotionScheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object LiquidTokens {
    // Obsidian Dark Neutrals (from Figma Y7vHmA8ZO0ctUm3yekPyql)
    val Obsidian950 = Color(0xFF06080E)
    val Obsidian900 = Color(0xFF0B101B)
    val Obsidian800 = Color(0xFF12192A)
    val Obsidian700 = Color(0xFF1C253B)
    val Obsidian600 = Color(0xFF293552)

    // Silk Pearl Light Neutrals
    val Pearl50 = Color(0xFFF6F8FC)
    val Pearl100 = Color(0xFFECF0F7)
    val Pearl200 = Color(0xFFDBE2F0)
    val Ink900 = Color(0xFF0D121F)
    val Ink700 = Color(0xFF3D4860)

    val Slate300 = Color(0xFFC5CFE3)
    val Slate400 = Color(0xFF8B98B4)

    // Bioluminescent & Dynamic Accents
    val Cyan300 = Color(0xFF67E8F9)
    val Cyan400 = Color(0xFF22D3EE)
    val Cyan600 = Color(0xFF0891B2)
    val Cyan900 = Color(0xFF0C3544)

    val Crimson300 = Color(0xFFFDA4AF)
    val Crimson400 = Color(0xFFFB7185)
    val Crimson500 = Color(0xFFF43F5E)
    val Crimson900 = Color(0xFF3E111D)

    val Azure300 = Color(0xFF7DD3FC)
    val Azure900 = Color(0xFF0D2A44)

    val Verdant300 = Color(0xFF6EE7B7)
    val Verdant500 = Color(0xFF10B981)
    val Verdant900 = Color(0xFF0A3327)

    val Amber300 = Color(0xFFFCD34D)
    val Amber500 = Color(0xFFF59E0B)
    val Amber900 = Color(0xFF3A2607)

    // Spacing & Radii
    val SpaceXs = 8.dp
    val SpaceSm = 12.dp
    val SpaceMd = 16.dp
    val SpaceLg = 24.dp
    val RadiusMd = 16.dp
    val RadiusLg = 24.dp
    val RadiusXl = 32.dp
}

data class LiquidPalette(
    val isDark: Boolean,
    val bgCanvas: Color,
    val bgSurface: Color,
    val bgSurfaceHigh: Color,
    val glassClear: Color,
    val glassFrosted: Color,
    val glassDense: Color,
    val glassBorder: Color,
    val glassHighlight: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val accentPrimary: Color,
    val accentOnPrimary: Color,
    val accentContainer: Color,
    val statusCompleted: Color,
    val statusRating: Color,
)

val DarkLiquidPalette = LiquidPalette(
    isDark = true,
    bgCanvas = LiquidTokens.Obsidian950,
    bgSurface = LiquidTokens.Obsidian900,
    bgSurfaceHigh = LiquidTokens.Obsidian800,
    glassClear = Color(0x3D12192A),
    glassFrosted = Color(0x8F12192A),
    glassDense = Color(0xC41C253B),
    glassBorder = Color(0x24FFFFFF),
    glassHighlight = Color(0x47FFFFFF),
    textPrimary = LiquidTokens.Pearl50,
    textSecondary = LiquidTokens.Slate300,
    textMuted = LiquidTokens.Slate400,
    accentPrimary = LiquidTokens.Cyan400,
    accentOnPrimary = LiquidTokens.Obsidian950,
    accentContainer = LiquidTokens.Cyan900,
    statusCompleted = LiquidTokens.Verdant500,
    statusRating = LiquidTokens.Amber300,
)

val LightLiquidPalette = LiquidPalette(
    isDark = false,
    bgCanvas = LiquidTokens.Pearl50,
    bgSurface = LiquidTokens.Pearl100,
    bgSurfaceHigh = LiquidTokens.Pearl200,
    glassClear = Color(0x6BFFFFFF),
    glassFrosted = Color(0xADFFFFFF),
    glassDense = Color(0xDBF6F8FC),
    glassBorder = Color(0x1F0D121F),
    glassHighlight = Color(0xE0FFFFFF),
    textPrimary = LiquidTokens.Ink900,
    textSecondary = LiquidTokens.Ink700,
    textMuted = Color(0xFF5A6680),
    accentPrimary = LiquidTokens.Cyan600,
    accentOnPrimary = Color.White,
    accentContainer = Color(0x240891B2),
    statusCompleted = LiquidTokens.Verdant500,
    statusRating = LiquidTokens.Amber500,
)

val LocalLiquidPalette = staticCompositionLocalOf { DarkLiquidPalette }

private val DarkColorScheme = darkColorScheme(
    primary = LiquidTokens.Cyan400,
    onPrimary = LiquidTokens.Obsidian950,
    primaryContainer = LiquidTokens.Cyan900,
    secondary = LiquidTokens.Crimson400,
    background = LiquidTokens.Obsidian950,
    surface = LiquidTokens.Obsidian900,
    surfaceVariant = LiquidTokens.Obsidian800,
    onBackground = LiquidTokens.Pearl50,
    onSurface = LiquidTokens.Pearl50,
    onSurfaceVariant = LiquidTokens.Slate300,
)

private val LightColorScheme = lightColorScheme(
    primary = LiquidTokens.Cyan600,
    onPrimary = Color.White,
    primaryContainer = LiquidTokens.Pearl200,
    secondary = LiquidTokens.Crimson500,
    background = LiquidTokens.Pearl50,
    surface = LiquidTokens.Pearl100,
    surfaceVariant = LiquidTokens.Pearl200,
    onBackground = LiquidTokens.Ink900,
    onSurface = LiquidTokens.Ink900,
    onSurfaceVariant = LiquidTokens.Ink700,
)

private val LiquidTypography = Typography(
    displayMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 34.sp,
        lineHeight = 40.sp,
        letterSpacing = (-0.8).sp,
    ),
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 26.sp,
        lineHeight = 32.sp,
        letterSpacing = (-0.4).sp,
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
        lineHeight = 24.sp,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        lineHeight = 20.sp,
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.sp,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 19.sp,
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp,
        lineHeight = 16.sp,
        letterSpacing = 0.3.sp,
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Bold,
        fontSize = 10.sp,
        lineHeight = 14.sp,
        letterSpacing = 0.8.sp,
    ),
)

@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun KairosLiquidTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit,
) {
    val palette = if (darkTheme) DarkLiquidPalette else LightLiquidPalette
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme

    CompositionLocalProvider(LocalLiquidPalette provides palette) {
        MaterialExpressiveTheme(
            colorScheme = colorScheme,
            typography = LiquidTypography,
            motionScheme = MotionScheme.expressive(),
            content = content,
        )
    }
}
