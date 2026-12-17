import React from 'react';
import { Play, Star } from 'lucide-react';
import type { AnimeEntry } from '../types/anime';

/**
 * M3 Expressive 12-lobe Scalloped Score Badge matching Figma `Rating/ScallopedBadge`
 * and the Attack on Titan reference screenshot.
 */
export const ScallopedScoreBadge: React.FC<{
  score: number;
  accent?: string;
  size?: number;
}> = ({ score, accent = 'var(--dyn-accent)', size = 66 }) => {
  const lobes = 12;
  const cx = 50;
  const cy = 50;
  const outerR = 45;
  const innerR = 37;
  const pts: string[] = [];
  for (let i = 0; i < lobes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI * i) / lobes - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
      }}
      aria-label={`Score ${score.toFixed(1)}`}
    >
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <polygon
          points={pts.join(' ')}
          fill="rgba(11, 16, 27, 0.72)"
          stroke={accent}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="mono"
        style={{
          position: 'absolute',
          fontSize: Math.round(size * 0.27),
          fontWeight: 600,
          color: '#F6F8FC',
        }}
      >
        {score.toFixed(1)}
      </span>
    </div>
  );
};

/**
 * M3 Expressive Wavy Episode Progress Bar.
 * Renders a smooth sine-wave stroke up to the watched fraction and a clean track beyond it.
 */
export const WavyProgressBar: React.FC<{
  watched: number;
  total: number;
  accent?: string;
  statusLabel?: string;
  onAdjust?: () => void;
}> = ({ watched, total, accent = 'var(--dyn-accent)', statusLabel, onAdjust }) => {
  const pct = total > 0 ? Math.min(1, Math.max(0, watched / total)) : 0;
  const width = 400;
  const activeWidth = Math.max(12, Math.round(width * pct));

  // Build sine wave path across activeWidth
  const amplitude = 3.2;
  const freq = 0.22;
  const points: string[] = [];
  for (let x = 0; x <= activeWidth; x += 4) {
    const y = 10 + Math.sin(x * freq) * amplitude;
    points.push(`${x === 0 ? 'M' : 'L'}${x} ${y.toFixed(2)}`);
  }

  return (
    <div
      className="detail-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        cursor: onAdjust ? 'pointer' : 'default',
      }}
      onClick={onAdjust}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 15, fontWeight: 700 }}>Watching progress</span>
        <span className="mono" style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>
          <strong style={{ color: '#F6F8FC' }}>{watched}</strong> / {total} EP
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} 20`}
        width="100%"
        height="20"
        preserveAspectRatio="none"
        style={{ display: 'block' }}
      >
        <line
          x1="0"
          y1="10"
          x2={width}
          y2="10"
          stroke="rgba(255, 255, 255, 0.16)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {pct > 0 && (
          <path
            d={points.join(' ')}
            fill="none"
            stroke={accent}
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        )}
      </svg>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          color: 'var(--color-text-muted)',
        }}
      >
        <span>{statusLabel ?? (watched >= total ? 'Completed' : `${total - watched} episodes remaining`)}</span>
        {onAdjust && <span style={{ color: accent, fontWeight: 600 }}>Tap to update</span>}
      </div>
    </div>
  );
};

export const AnimePosterCard: React.FC<{
  anime: AnimeEntry;
  onSelect: (id: string) => void;
  titleLang?: 'English' | 'Romaji';
}> = ({ anime, onSelect, titleLang = 'English' }) => (
  <article className="poster-card" onClick={() => onSelect(anime.id)}>
    <div className="poster-frame">
      <img src={anime.artwork} alt={anime.title} loading="lazy" />
      <span className="poster-score-pill glass-l1">
        ★ {anime.score.toFixed(1)}
      </span>
    </div>
    <div className="poster-title">
      {titleLang === 'Romaji' ? anime.nativeTitle.split('·')[1]?.trim() || anime.title : anime.title}
    </div>
    <div className="poster-meta">
      EP {String(anime.watchedEpisodes).padStart(2, '0')} / {anime.totalEpisodes} · {anime.genres[0]}
    </div>
  </article>
);

export const ContinueWatchingCard: React.FC<{
  anime: AnimeEntry;
  onSelect: (id: string) => void;
  onQuickAdvance: (id: string) => void;
}> = ({ anime, onSelect, onQuickAdvance }) => {
  const pct = anime.totalEpisodes > 0 ? (anime.watchedEpisodes / anime.totalEpisodes) * 100 : 0;
  return (
    <div className="cw-card glass-l2" onClick={() => onSelect(anime.id)}>
      <img className="cw-thumb" src={anime.artwork} alt={anime.title} />
      <div className="cw-info">
        <div className="cw-title">{anime.title}</div>
        <div className="cw-sub">
          EP {String(anime.watchedEpisodes).padStart(2, '0')} / {anime.totalEpisodes} ·{' '}
          {anime.nextAiring ?? anime.airingStatus}
        </div>
        <div className="mini-progress-track">
          <div className="mini-progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <button
        type="button"
        className="circle-glass-btn glass-l1"
        title="Increment +1 Episode"
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdvance(anime.id);
        }}
        style={{ width: 36, height: 36, color: 'var(--color-accent-primary)' }}
      >
        <Play size={15} fill="currentColor" />
      </button>
    </div>
  );
};

export const CompactListRow: React.FC<{
  anime: AnimeEntry;
  rankLabel?: string;
  trailingText?: string;
  onSelect: (id: string) => void;
}> = ({ anime, rankLabel, trailingText, onSelect }) => (
  <div className="compact-row glass-l2" onClick={() => onSelect(anime.id)}>
    {rankLabel && (
      <span
        className="mono"
        style={{
          minWidth: 32,
          fontSize: 13,
          fontWeight: 700,
          color: 'var(--color-accent-primary)',
        }}
      >
        {rankLabel}
      </span>
    )}
    <img
      src={anime.artwork}
      alt={anime.title}
      style={{ width: 44, height: 56, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
    />
    <div style={{ flex: 1, minWidth: 0 }}>
      <div
        style={{
          fontSize: 14,
          fontWeight: 700,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {anime.title}
      </div>
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
        {anime.studio} · {anime.watchedEpisodes}/{anime.totalEpisodes} EP
      </div>
    </div>
    <span
      className="mono"
      style={{
        fontSize: 12,
        fontWeight: 700,
        color: trailingText === 'COMPLETED' ? '#6ee7b7' : '#fcd34d',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        flexShrink: 0,
      }}
    >
      {!trailingText && <Star size={12} fill="#fcd34d" color="#fcd34d" />}
      {trailingText ?? anime.score.toFixed(1)}
    </span>
  </div>
);
