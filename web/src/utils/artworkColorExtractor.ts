import type { ExtractedAtmosphere, PaletteSwatch } from '../types/anime';

const extractionCache = new Map<string, ExtractedAtmosphere>();

const FALLBACK_ATMOSPHERES: Record<string, ExtractedAtmosphere> = {
  crimson: {
    ambientBg: '#260a13',
    ambientSurface: '#1b0b12',
    accent: '#fb7185',
    accentSoft: 'rgba(251, 113, 133, 0.30)',
    onAccent: '#06080e',
    glowRgb: '251, 113, 133',
    swatches: [
      { hex: '#3e111d', ratio: 0.42, label: 'Ambient Deep' },
      { hex: '#fb7185', ratio: 0.28, label: 'Luminous Accent' },
      { hex: '#f43f5e', ratio: 0.18, label: 'Crimson Core' },
      { hex: '#fda4af', ratio: 0.12, label: 'Specular Rim' },
    ],
    source: 'fallback',
  },
  azure: {
    ambientBg: '#091d33',
    ambientSurface: '#0d1b2d',
    accent: '#7dd3fc',
    accentSoft: 'rgba(125, 211, 252, 0.28)',
    onAccent: '#06080e',
    glowRgb: '125, 211, 252',
    swatches: [
      { hex: '#0d2a44', ratio: 0.45, label: 'Ambient Deep' },
      { hex: '#7dd3fc', ratio: 0.27, label: 'Luminous Accent' },
      { hex: '#0ea5e9', ratio: 0.18, label: 'Azure Core' },
      { hex: '#bae6fd', ratio: 0.10, label: 'Specular Rim' },
    ],
    source: 'fallback',
  },
  verdant: {
    ambientBg: '#08241c',
    ambientSurface: '#0b1e19',
    accent: '#6ee7b7',
    accentSoft: 'rgba(110, 231, 183, 0.28)',
    onAccent: '#06080e',
    glowRgb: '110, 231, 183',
    swatches: [
      { hex: '#0a3327', ratio: 0.44, label: 'Ambient Deep' },
      { hex: '#6ee7b7', ratio: 0.29, label: 'Luminous Accent' },
      { hex: '#10b981', ratio: 0.17, label: 'Verdant Core' },
      { hex: '#a7f3d0', ratio: 0.10, label: 'Specular Rim' },
    ],
    source: 'fallback',
  },
  amber: {
    ambientBg: '#271906',
    ambientSurface: '#1d150a',
    accent: '#fcd34d',
    accentSoft: 'rgba(252, 211, 77, 0.28)',
    onAccent: '#06080e',
    glowRgb: '252, 211, 77',
    swatches: [
      { hex: '#3a2607', ratio: 0.40, label: 'Ambient Deep' },
      { hex: '#fcd34d', ratio: 0.30, label: 'Luminous Accent' },
      { hex: '#f59e0b', ratio: 0.20, label: 'Amber Core' },
      { hex: '#fde68a', ratio: 0.10, label: 'Specular Rim' },
    ],
    source: 'fallback',
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360 / 360;
  if (s === 0) {
    const val = Math.round(l * 255);
    return [val, val, val];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ];
}

function toHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0'))
      .join('')
  );
}

interface Bucket {
  count: number;
  weightSum: number;
  rSum: number;
  gSum: number;
  bSum: number;
}

function resolveCorsSafeImageUrl(imageUrl: string): string {
  if (/^https?:\/\//i.test(imageUrl)) {
    return `/api/artwork/proxy?url=${encodeURIComponent(imageUrl)}`;
  }
  return imageUrl;
}

/**
 * Extracts dominant ambient + luminous accent atmosphere directly from image pixels
 * using an offscreen HTML5 Canvas and HSL-weighted hue quantization.
 */
export async function extractArtworkAtmosphere(
  imageUrl: string,
  fallbackKey: 'crimson' | 'azure' | 'verdant' | 'amber' = 'azure',
): Promise<ExtractedAtmosphere> {
  if (extractionCache.has(imageUrl)) {
    return extractionCache.get(imageUrl)!;
  }

  try {
    const safeUrl = resolveCorsSafeImageUrl(imageUrl);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = safeUrl;
    });

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return FALLBACK_ATMOSPHERES[fallbackKey];

    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    // Quantize into 24 hue buckets + 1 neutral bucket
    const buckets = new Map<number, Bucket>();
    let totalPixels = 0;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const [h, s, l] = rgbToHsl(r, g, b);

      // Ignore near-pure black and near-pure white specular pixels for dominant hue scoring
      if (l < 0.06 || l > 0.94) continue;
      totalPixels++;

      const bucketKey = s < 0.14 ? -1 : Math.floor(h / 15);
      // Weight colorful mid-tones higher so background shadows don't drown out artwork personality
      const vibrancyWeight = 0.35 + s * 1.65 * (1 - Math.abs(l - 0.52));

      const prev = buckets.get(bucketKey) ?? {
        count: 0,
        weightSum: 0,
        rSum: 0,
        gSum: 0,
        bSum: 0,
      };
      prev.count += 1;
      prev.weightSum += vibrancyWeight;
      prev.rSum += r * vibrancyWeight;
      prev.gSum += g * vibrancyWeight;
      prev.bSum += b * vibrancyWeight;
      buckets.set(bucketKey, prev);
    }

    if (buckets.size === 0 || totalPixels === 0) {
      return FALLBACK_ATMOSPHERES[fallbackKey];
    }

    const sorted = [...buckets.entries()]
      .filter(([key]) => key !== -1)
      .sort((a, b) => b[1].weightSum - a[1].weightSum);

    const dominant = sorted[0]?.[1] ?? [...buckets.values()][0];
    const secondary = sorted[1]?.[1] ?? dominant;

    const avgR = dominant.rSum / dominant.weightSum;
    const avgG = dominant.gSum / dominant.weightSum;
    const avgB = dominant.bSum / dominant.weightSum;
    const [domH, domS] = rgbToHsl(avgR, avgG, avgB);

    // Derive deep readable ambient background and elevated surface from extracted hue
    const [bgR, bgG, bgB] = hslToRgb(domH, clamp(domS * 0.85, 0.28, 0.65), 0.10);
    const [surfR, surfG, surfB] = hslToRgb(domH, clamp(domS * 0.72, 0.24, 0.54), 0.14);

    // Derive luminous high-contrast accent (ensuring bright readability on dark obsidian glass)
    const [accR, accG, accB] = hslToRgb(domH, clamp(Math.max(domS, 0.68), 0.62, 0.94), 0.70);
    const [coreR, coreG, coreB] = hslToRgb(domH, clamp(Math.max(domS, 0.72), 0.65, 0.95), 0.56);

    const secR = secondary.rSum / secondary.weightSum;
    const secG = secondary.gSum / secondary.weightSum;
    const secB = secondary.bSum / secondary.weightSum;
    const [secH, secS] = rgbToHsl(secR, secG, secB);
    const [rimR, rimG, rimB] = hslToRgb(secH, clamp(secS, 0.45, 0.88), 0.76);

    const totalWeight = [...buckets.values()].reduce((acc, b) => acc + b.count, 0) || 1;
    const swatches: PaletteSwatch[] = [
      {
        hex: toHex(bgR, bgG, bgB),
        ratio: Number(((dominant.count / totalWeight) * 0.9 + 0.1).toFixed(2)),
        label: 'Ambient Deep',
      },
      {
        hex: toHex(accR, accG, accB),
        ratio: Number(clamp(dominant.count / totalWeight, 0.18, 0.45).toFixed(2)),
        label: 'Extracted Accent',
      },
      {
        hex: toHex(coreR, coreG, coreB),
        ratio: Number(clamp((secondary.count / totalWeight) * 0.8, 0.12, 0.35).toFixed(2)),
        label: 'Core Chroma',
      },
      {
        hex: toHex(rimR, rimG, rimB),
        ratio: 0.12,
        label: 'Secondary Rim',
      },
    ];

    const result: ExtractedAtmosphere = {
      ambientBg: toHex(bgR, bgG, bgB),
      ambientSurface: toHex(surfR, surfG, surfB),
      accent: toHex(accR, accG, accB),
      accentSoft: `rgba(${accR}, ${accG}, ${accB}, 0.30)`,
      onAccent: '#06080e',
      glowRgb: `${accR}, ${accG}, ${accB}`,
      swatches,
      source: 'pixel-canvas',
    };

    extractionCache.set(imageUrl, result);
    return result;
  } catch {
    return FALLBACK_ATMOSPHERES[fallbackKey];
  }
}

export function getFallbackAtmosphere(
  key: 'crimson' | 'azure' | 'verdant' | 'amber',
): ExtractedAtmosphere {
  return FALLBACK_ATMOSPHERES[key];
}
