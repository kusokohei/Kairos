package com.kairos.liquidai.ui.theme

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.drawable.BitmapDrawable
import androidx.annotation.DrawableRes
import androidx.compose.ui.graphics.Color
import androidx.core.graphics.ColorUtils
import coil.ImageLoader
import coil.request.ImageRequest
import coil.request.SuccessResult
import com.kairos.liquidai.model.AtmosphereKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlin.math.abs
import kotlin.math.max

data class ExtractedAtmosphere(
    val ambientBg: Color,
    val ambientSurface: Color,
    val accent: Color,
    val coreChroma: Color,
    val secondaryRim: Color,
    val onAccent: Color,
    val swatches: List<Pair<String, Color>>,
)

object ArtworkColorExtractor {
    private val cache = mutableMapOf<String, ExtractedAtmosphere>()

    private data class Bucket(
        var count: Int = 0,
        var weightSum: Float = 0f,
        var rSum: Float = 0f,
        var gSum: Float = 0f,
        var bSum: Float = 0f,
    )

    suspend fun extractFromUrlOrDrawable(
        context: Context,
        imageUrl: String?,
        @DrawableRes fallbackResId: Int,
        fallbackKey: AtmosphereKey,
    ): ExtractedAtmosphere {
        if (!imageUrl.isNullOrBlank() && imageUrl.startsWith("http")) {
            cache[imageUrl]?.let { return it }
            val loadedBitmap = withContext(Dispatchers.IO) {
                runCatching {
                    val loader = ImageLoader(context)
                    val req = ImageRequest.Builder(context)
                        .data(imageUrl)
                        .allowHardware(false)
                        .size(128, 128)
                        .build()
                    val result = loader.execute(req)
                    if (result is SuccessResult) {
                        (result.drawable as? BitmapDrawable)?.bitmap
                    } else null
                }.getOrNull()
            }
            if (loadedBitmap != null) {
                return extractFromBitmap(imageUrl, loadedBitmap, fallbackKey, recycleInput = false)
            }
        }
        return extractFromDrawable(context, fallbackResId, fallbackKey)
    }

    fun extractFromDrawable(
        context: Context,
        @DrawableRes resId: Int,
        fallbackKey: AtmosphereKey,
    ): ExtractedAtmosphere {
        val key = "res:$resId"
        cache[key]?.let { return it }

        val decoded = runCatching {
            val opts = BitmapFactory.Options().apply { inSampleSize = 4 }
            BitmapFactory.decodeResource(context.resources, resId, opts)
        }.getOrNull() ?: return fallbackAtmosphere(fallbackKey)

        return extractFromBitmap(key, decoded, fallbackKey, recycleInput = true)
    }

    fun extractFromBitmap(
        cacheKey: String,
        decoded: Bitmap,
        fallbackKey: AtmosphereKey,
        recycleInput: Boolean = false,
    ): ExtractedAtmosphere {
        cache[cacheKey]?.let { return it }

        val scaled = Bitmap.createScaledBitmap(decoded, 64, 64, true)
        val pixels = IntArray(64 * 64)
        scaled.getPixels(pixels, 0, 64, 0, 0, 64, 64)
        if (scaled != decoded) scaled.recycle()
        if (recycleInput) decoded.recycle()

        val buckets = mutableMapOf<Int, Bucket>()
        val hsl = FloatArray(3)
        var totalValid = 0

        for (pixel in pixels) {
            val a = (pixel ushr 24) and 0xFF
            if (a < 128) continue
            val r = (pixel ushr 16) and 0xFF
            val g = (pixel ushr 8) and 0xFF
            val b = pixel and 0xFF

            ColorUtils.RGBToHSL(r, g, b, hsl)
            val h = hsl[0]
            val s = hsl[1]
            val l = hsl[2]
            if (l < 0.06f || l > 0.94f) continue
            totalValid++

            val key = if (s < 0.14f) -1 else (h / 15f).toInt().coerceIn(0, 23)
            val vibrancy = 0.35f + s * 1.65f * (1f - abs(l - 0.52f))
            val bucket = buckets.getOrPut(key) { Bucket() }
            bucket.count++
            bucket.weightSum += vibrancy
            bucket.rSum += r * vibrancy
            bucket.gSum += g * vibrancy
            bucket.bSum += b * vibrancy
        }

        if (buckets.isEmpty() || totalValid == 0) {
            return fallbackAtmosphere(fallbackKey)
        }

        val sorted = buckets.entries
            .filter { it.key != -1 }
            .sortedByDescending { it.value.weightSum }

        val dominant = sorted.firstOrNull()?.value ?: buckets.values.first()
        val secondary = sorted.getOrNull(1)?.value ?: dominant

        val domHsl = FloatArray(3)
        ColorUtils.RGBToHSL(
            (dominant.rSum / dominant.weightSum).toInt(),
            (dominant.gSum / dominant.weightSum).toInt(),
            (dominant.bSum / dominant.weightSum).toInt(),
            domHsl,
        )

        val secHsl = FloatArray(3)
        ColorUtils.RGBToHSL(
            (secondary.rSum / secondary.weightSum).toInt(),
            (secondary.gSum / secondary.weightSum).toInt(),
            (secondary.bSum / secondary.weightSum).toInt(),
            secHsl,
        )

        val ambientBg = hslColor(domHsl[0], domHsl[1].coerceIn(0.28f, 0.65f), 0.10f)
        val ambientSurface = hslColor(domHsl[0], domHsl[1].coerceIn(0.24f, 0.54f), 0.15f)
        val accent = hslColor(domHsl[0], max(domHsl[1], 0.68f).coerceIn(0.62f, 0.94f), 0.70f)
        val core = hslColor(domHsl[0], max(domHsl[1], 0.72f).coerceIn(0.65f, 0.95f), 0.56f)
        val rim = hslColor(secHsl[0], secHsl[1].coerceIn(0.45f, 0.88f), 0.76f)

        val result = ExtractedAtmosphere(
            ambientBg = ambientBg,
            ambientSurface = ambientSurface,
            accent = accent,
            coreChroma = core,
            secondaryRim = rim,
            onAccent = LiquidTokens.Obsidian950,
            swatches = listOf(
                "Ambient Deep" to ambientBg,
                "Extracted Accent" to accent,
                "Core Chroma" to core,
                "Secondary Rim" to rim,
            ),
        )
        cache[cacheKey] = result
        return result
    }

    private fun hslColor(h: Float, s: Float, l: Float): Color {
        val argb = ColorUtils.HSLToColor(floatArrayOf(h, s, l))
        return Color(argb)
    }

    fun fallbackAtmosphere(key: AtmosphereKey): ExtractedAtmosphere = when (key) {
        AtmosphereKey.CRIMSON -> ExtractedAtmosphere(
            ambientBg = Color(0xFF260A13),
            ambientSurface = LiquidTokens.Crimson900,
            accent = LiquidTokens.Crimson400,
            coreChroma = LiquidTokens.Crimson500,
            secondaryRim = LiquidTokens.Crimson300,
            onAccent = LiquidTokens.Obsidian950,
            swatches = listOf(
                "Ambient Deep" to LiquidTokens.Crimson900,
                "Extracted Accent" to LiquidTokens.Crimson400,
                "Core Chroma" to LiquidTokens.Crimson500,
                "Secondary Rim" to LiquidTokens.Crimson300,
            ),
        )
        AtmosphereKey.AZURE -> ExtractedAtmosphere(
            ambientBg = Color(0xFF091D33),
            ambientSurface = LiquidTokens.Azure900,
            accent = LiquidTokens.Azure300,
            coreChroma = Color(0xFF0EA5E9),
            secondaryRim = Color(0xFFBAE6FD),
            onAccent = LiquidTokens.Obsidian950,
            swatches = listOf(
                "Ambient Deep" to LiquidTokens.Azure900,
                "Extracted Accent" to LiquidTokens.Azure300,
                "Core Chroma" to Color(0xFF0EA5E9),
                "Secondary Rim" to Color(0xFFBAE6FD),
            ),
        )
        AtmosphereKey.VERDANT -> ExtractedAtmosphere(
            ambientBg = Color(0xFF08241C),
            ambientSurface = LiquidTokens.Verdant900,
            accent = LiquidTokens.Verdant300,
            coreChroma = LiquidTokens.Verdant500,
            secondaryRim = Color(0xFFA7F3D0),
            onAccent = LiquidTokens.Obsidian950,
            swatches = listOf(
                "Ambient Deep" to LiquidTokens.Verdant900,
                "Extracted Accent" to LiquidTokens.Verdant300,
                "Core Chroma" to LiquidTokens.Verdant500,
                "Secondary Rim" to Color(0xFFA7F3D0),
            ),
        )
        AtmosphereKey.AMBER -> ExtractedAtmosphere(
            ambientBg = Color(0xFF271906),
            ambientSurface = LiquidTokens.Amber900,
            accent = LiquidTokens.Amber300,
            coreChroma = LiquidTokens.Amber500,
            secondaryRim = Color(0xFFFDE68A),
            onAccent = LiquidTokens.Obsidian950,
            swatches = listOf(
                "Ambient Deep" to LiquidTokens.Amber900,
                "Extracted Accent" to LiquidTokens.Amber300,
                "Core Chroma" to LiquidTokens.Amber500,
                "Secondary Rim" to Color(0xFFFDE68A),
            ),
        )
    }
}
