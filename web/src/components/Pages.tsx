import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  ImagePlus,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { CURATED_COLLECTIONS } from '../data/animeCatalog';
import type {
  AnimeEntry,
  AppSettings,
  ExtractedAtmosphere,
  TabRoute,
  WatchHistoryItem,
  WatchStatus,
} from '../types/anime';
import { extractArtworkAtmosphere } from '../utils/artworkColorExtractor';
import { AnimePosterCard, CompactListRow, ContinueWatchingCard } from './LiquidWidgets';

export const HomeView: React.FC<{
  catalog: AnimeEntry[];
  settings: AppSettings;
  onSelectAnime: (id: string) => void;
  onQuickAdvance: (id: string) => void;
  onToggleCustomList: (id: string, list: string) => void;
  onOpenOnboarding: () => void;
}> = ({ catalog, settings, onSelectAnime, onQuickAdvance, onToggleCustomList, onOpenOnboarding }) => {
  const featured = catalog[0];
  const continueWatching = catalog.filter((a) => a.status === 'Watching').slice(0, 3);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div className="home-hero-grid">
        <div className="hero-spotlight" onClick={() => onSelectAnime(featured.id)}>
          <img className="hero-img" src={featured.artwork} alt={featured.title} />
          <div className="hero-scrim" />
          <div className="hero-content">
            <span className="micro-label" style={{ color: '#fb7185' }}>
              FEATURED SIMULCAST · {featured.studio}
            </span>
            <h1 className="display-hero">{featured.title}</h1>
            <p style={{ margin: 0, fontSize: 14, color: '#CBD5E1', lineHeight: 1.55 }}>
              {featured.synopsis}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
              <button
                type="button"
                className="lqd-btn lqd-btn-primary"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnime(featured.id);
                }}
              >
                <Play size={15} fill="currentColor" /> Watch Now
              </button>
              <button
                type="button"
                className="lqd-btn glass-l2"
                style={{ color: '#F6F8FC' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCustomList(featured.id, 'Priority');
                }}
              >
                {featured.customLists.includes('Priority') ? '✓ In Priority' : '+ Add to Watchlist'}
              </button>
              <button
                type="button"
                className="lqd-btn glass-l1"
                style={{ color: '#C5CFE3' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenOnboarding();
                }}
              >
                Sync Trackers
              </button>
            </div>
          </div>
        </div>

        <div className="jump-back-panel glass-l2">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 className="title-lg">Jump Back In</h2>
            <span className="mono" style={{ fontSize: 11, color: 'var(--color-accent-primary)' }}>
              {continueWatching.length} ACTIVE
            </span>
          </div>
          {continueWatching.map((item) => (
            <ContinueWatchingCard
              key={item.id}
              anime={item}
              onSelect={onSelectAnime}
              onQuickAdvance={onQuickAdvance}
            />
          ))}
        </div>
      </div>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 className="headline-lg">Picked For Tonight · Dynamic Atmospheres</h2>
          <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
            Open any title to extract artwork lighting
          </span>
        </div>
        <div className="poster-grid">
          {catalog.map((anime) => (
            <AnimePosterCard
              key={anime.id}
              anime={anime}
              onSelect={onSelectAnime}
              titleLang={settings.titleLanguage}
            />
          ))}
        </div>
      </section>
    </div>
  );
};

export const DiscoverView: React.FC<{
  catalog: AnimeEntry[];
  settings: AppSettings;
  onSelectAnime: (id: string) => void;
}> = ({ catalog, settings, onSelectAnime }) => {
  const [timeframe, setTimeframe] = useState<'24 Hours' | 'This Week' | 'All Time'>('24 Hours');
  const [seasonFilter, setSeasonFilter] = useState<string>('ALL');
  const [genreFilter, setGenreFilter] = useState<string>('All');

  const sorted = useMemo(() => {
    const list = catalog.filter((a) => {
      const seasonOk = seasonFilter === 'ALL' || a.season === seasonFilter;
      const genreOk = genreFilter === 'All' || a.genres.includes(genreFilter);
      return seasonOk && genreOk;
    });
    return [...list].sort((a, b) => {
      if (timeframe === 'All Time') return a.ratedRank - b.ratedRank;
      if (timeframe === 'This Week') return b.score - a.score;
      return a.popularityRank - b.popularityRank;
    });
  }, [catalog, timeframe, seasonFilter, genreFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
        <div>
          <span className="micro-label">LIVE CHARTS &amp; SIMULCAST</span>
          <h1 className="headline-lg">Trending &amp; Seasonal Discovery</h1>
        </div>
        <div className="chip-row">
          {(['24 Hours', 'This Week', 'All Time'] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              className={`lqd-chip ${timeframe === tf ? 'selected' : ''}`}
              onClick={() => setTimeframe(tf)}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* Live Airing Strip */}
      <div
        className="glass-l2"
        style={{
          padding: '14px 20px',
          borderRadius: 18,
          borderColor: 'rgba(34, 211, 238, 0.45)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 600 }}>
          <Flame size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#22D3EE' }} />
          AIRING TONIGHT · Crimson Eclipse Ep 19 (21:30 JST) · Neon Monorail Ep 10 (23:00 JST)
        </span>
        <span className="micro-label">LIVE SCHEDULE</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
        <div className="chip-row">
          {['All', 'Dark Fantasy', 'Sci-Fi', 'Fantasy', 'Drama'].map((g) => (
            <button
              key={g}
              type="button"
              className={`lqd-chip ${genreFilter === g ? 'selected' : ''}`}
              onClick={() => setGenreFilter(g)}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="chip-row">
          {[
            ['ALL', 'All Seasons'],
            ['FALL 2026', 'Fall 2026'],
            ['SUMMER 2026', 'Summer 2026'],
            ['WINTER 2027', 'Winter 2027'],
          ].map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              className={`lqd-chip ${seasonFilter === val ? 'selected' : ''}`}
              onClick={() => setSeasonFilter(val)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Top 3 Leaderboard */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
        {sorted.slice(0, 3).map((anime, idx) => (
          <CompactListRow
            key={anime.id}
            anime={anime}
            rankLabel={`#${String(idx + 1).padStart(2, '0')}`}
            onSelect={onSelectAnime}
          />
        ))}
      </div>

      <div className="poster-grid">
        {sorted.map((anime) => (
          <AnimePosterCard
            key={anime.id}
            anime={anime}
            onSelect={onSelectAnime}
            titleLang={settings.titleLanguage}
          />
        ))}
      </div>
    </div>
  );
};

export const SearchView: React.FC<{
  catalog: AnimeEntry[];
  query: string;
  onQueryChange: (q: string) => void;
  settings: AppSettings;
  onSelectAnime: (id: string) => void;
}> = ({ catalog, query, onQueryChange, settings, onSelectAnime }) => {
  const [genre, setGenre] = useState<string>('All');
  const [format, setFormat] = useState<string>('All');
  const [atmosphere, setAtmosphere] = useState<string>('All');
  const [showFilterModal, setShowFilterModal] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((a) => {
      const qMatch =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.studio.toLowerCase().includes(q) ||
        a.genres.some((g) => g.toLowerCase().includes(q)) ||
        a.atmosphereKey.includes(q);
      const gMatch = genre === 'All' || a.genres.includes(genre);
      const fMatch = format === 'All' || a.format === format;
      const aMatch = atmosphere === 'All' || a.atmosphereKey === atmosphere;
      return qMatch && gMatch && fMatch && aMatch;
    });
  }, [catalog, query, genre, format, atmosphere]);

  return (
    <div className="search-layout">
      <aside className="glass-l2" style={{ borderRadius: 24, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="micro-label">FILTERS &amp; MOOD</span>
          <button
            type="button"
            className="lqd-chip"
            onClick={() => {
              setGenre('All');
              setFormat('All');
              setAtmosphere('All');
              onQueryChange('');
            }}
          >
            Reset
          </button>
        </div>

        <div>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>GENRE</div>
          <div className="chip-row">
            {['All', 'Dark Fantasy', 'Action', 'Sci-Fi', 'Fantasy', 'Drama'].map((g) => (
              <button
                key={g}
                type="button"
                className={`lqd-chip ${genre === g ? 'selected' : ''}`}
                onClick={() => setGenre(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>FORMAT</div>
          <div className="chip-row">
            {['All', 'TV', 'Movie', 'OVA'].map((f) => (
              <button
                key={f}
                type="button"
                className={`lqd-chip ${format === f ? 'selected' : ''}`}
                onClick={() => setFormat(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>ATMOSPHERE AURA</div>
          <div className="chip-row">
            {[
              ['All', 'All'],
              ['crimson', 'Crimson'],
              ['azure', 'Azure'],
              ['verdant', 'Verdant'],
              ['amber', 'Amber'],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={`lqd-chip ${atmosphere === val ? 'selected' : ''}`}
                onClick={() => setAtmosphere(val)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </aside>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <h1 className="headline-lg">
              {filtered.length} {filtered.length === 1 ? 'Result' : 'Results'}
              {query ? ` for "${query}"` : ' · Explore by Atmosphere'}
            </h1>
          </div>
          <button
            type="button"
            className="lqd-btn glass-l2"
            onClick={() => setShowFilterModal(true)}
          >
            <SlidersHorizontal size={15} /> Mood Quick-Pick
          </button>
        </div>

        <div className="poster-grid">
          {filtered.map((anime) => (
            <AnimePosterCard
              key={anime.id}
              anime={anime}
              onSelect={onSelectAnime}
              titleLang={settings.titleLanguage}
            />
          ))}
        </div>
      </div>

      {showFilterModal && (
        <div className="modal-overlay" onClick={() => setShowFilterModal(false)}>
          <div className="modal-card glass-l3" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="title-lg">Filter &amp; Atmosphere Mood</h3>
              <button type="button" onClick={() => setShowFilterModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="bento-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {CURATED_COLLECTIONS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  className="glass-l2"
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    textAlign: 'left',
                    background: col.bg,
                    borderColor: `${col.accent}55`,
                  }}
                  onClick={() => {
                    setAtmosphere(col.key);
                    setShowFilterModal(false);
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, color: col.accent }}>
                    {col.key.toUpperCase()}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#F6F8FC', marginTop: 4 }}>
                    {col.title}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const LibraryView: React.FC<{
  catalog: AnimeEntry[];
  history: WatchHistoryItem[];
  settings: AppSettings;
  onSelectAnime: (id: string) => void;
}> = ({ catalog, history, settings, onSelectAnime }) => {
  const [segment, setSegment] = useState<'All' | WatchStatus | 'History'>('All');
  const [listTag, setListTag] = useState<string>('All');

  const items = useMemo(() => {
    return catalog.filter((a) => {
      const segOk = segment === 'All' || segment === 'History' || a.status === segment;
      const tagOk = listTag === 'All' || a.customLists.includes(listTag);
      return segOk && tagOk;
    });
  }, [catalog, segment, listTag]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
        <div>
          <span className="micro-label">PERSONAL COLLECTION · ANILIST SYNC</span>
          <h1 className="headline-lg">My Watchlist &amp; History</h1>
        </div>
        <div className="segmented-pill">
          {(['All', 'Watching', 'Plan to Watch', 'Completed', 'History'] as const).map((seg) => (
            <button
              key={seg}
              type="button"
              className={`seg-item ${segment === seg ? 'active' : ''}`}
              onClick={() => setSegment(seg)}
            >
              {seg}
            </button>
          ))}
        </div>
      </div>

      {segment === 'History' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {history.map((h) => (
            <div
              key={h.id}
              className="compact-row glass-l2"
              onClick={() => onSelectAnime(h.animeId)}
            >
              <img
                src={h.artwork}
                alt={h.animeTitle}
                style={{ width: 46, height: 60, borderRadius: 10, objectFit: 'cover' }}
              />
              <div style={{ flex: 1 }}>
                <span className="micro-label">{h.timestamp}</span>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{h.action}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{h.detail}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="chip-row">
            {['All', 'Priority', 'Weekend Binge', 'Sakuga Essentials', 'Atmospheric Fantasy'].map((tag) => (
              <button
                key={tag}
                type="button"
                className={`lqd-chip ${listTag === tag ? 'selected' : ''}`}
                onClick={() => setListTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>

          <div className="poster-grid">
            {items.map((anime) => (
              <AnimePosterCard
                key={anime.id}
                anime={anime}
                onSelect={onSelectAnime}
                titleLang={settings.titleLanguage}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export const CollectionsView: React.FC<{
  onFilterAtmosphere: (key: string) => void;
}> = ({ onFilterAtmosphere }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
    <div>
      <span className="micro-label">ATMOSPHERIC BENTO ARCHIVES</span>
      <h1 className="headline-lg">Curated Collections</h1>
    </div>
    <div className="bento-grid">
      {CURATED_COLLECTIONS.map((col) => (
        <div
          key={col.id}
          className="bento-card glass-l2"
          style={{ background: col.bg, borderColor: `${col.accent}55` }}
          onClick={() => onFilterAtmosphere(col.key)}
        >
          <img src={col.artwork} alt={col.title} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="micro-label" style={{ color: col.accent }}>
              COLLECTION
            </span>
            <h2 className="title-lg" style={{ color: '#F6F8FC' }}>
              {col.title}
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1' }}>{col.subtitle}</p>
            <span style={{ fontSize: 12, fontWeight: 700, color: col.accent }}>
              Explore Atmosphere →
            </span>
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const StatsAndProfileView: React.FC<{
  catalog: AnimeEntry[];
  theme: 'dark' | 'light';
  onSelectAnime: (id: string) => void;
  onNavigate: (tab: TabRoute) => void;
}> = ({ catalog, theme, onSelectAnime, onNavigate }) => {
  const totalEpisodes = catalog.reduce((s, a) => s + a.watchedEpisodes, 0);
  const completedCount = catalog.filter((a) => a.status === 'Completed').length;
  const meanScore =
    catalog.reduce((s, a) => s + a.score, 0) / Math.max(1, catalog.length);
  const daysWatched = ((totalEpisodes * 24) / 60 / 24).toFixed(1);

  const statPalette =
    theme === 'light'
      ? ['#0891B2', '#059669', '#B45309', '#E11D48']
      : ['#22D3EE', '#6EE7B7', '#FCD34D', '#FB7185'];

  const genreCounts = useMemo(() => {
    const map = new Map<string, number>();
    catalog.forEach((a) =>
      a.genres.forEach((g) => map.set(g, (map.get(g) ?? 0) + Math.max(1, a.watchedEpisodes))),
    );
    const total = [...map.values()].reduce((s, v) => s + v, 0) || 1;
    const palette =
      theme === 'light'
        ? ['#0891B2', '#E11D48', '#059669', '#B45309']
        : ['#22D3EE', '#FB7185', '#6EE7B7', '#FCD34D'];
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, val], idx) => ({
        name,
        pct: Math.round((val / total) * 100),
        color: palette[idx % palette.length],
      }));
  }, [catalog, theme]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div
        className="glass-l2"
        style={{
          borderRadius: 24,
          padding: 22,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 18,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <img
            src="/art/avatar.jpg"
            alt="Akira_Dev"
            style={{
              width: 68,
              height: 68,
              borderRadius: 999,
              objectFit: 'cover',
              border: '2px solid var(--color-accent-primary)',
            }}
          />
          <div>
            <h1 className="headline-lg">Akira_Dev</h1>
            <span style={{ fontSize: 13, color: 'var(--color-accent-primary)' }}>
              AniList · MAL · Simkl Synced
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 28 }}>
          <div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 700, color: statPalette[0] }}>
              {daysWatched}d
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Watch Time</div>
          </div>
          <div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 700, color: statPalette[1] }}>
              {totalEpisodes}
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Episodes</div>
          </div>
          <div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 700, color: statPalette[2] }}>
              {meanScore.toFixed(1)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Mean Score</div>
          </div>
          <div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 700, color: statPalette[3] }}>
              {completedCount}
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Completed</div>
          </div>
        </div>
      </div>

      <div className="detail-columns">
        <div className="glass-l2" style={{ borderRadius: 24, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <span className="micro-label">GENRE AFFINITY (LIVE TELEMETRY)</span>
          {genreCounts.map((g) => (
            <div key={g.name} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600 }}>
                <span>{g.name}</span>
                <span className="mono" style={{ color: g.color }}>
                  {g.pct}%
                </span>
              </div>
              <div className="mini-progress-track" style={{ height: 8 }}>
                <div
                  className="mini-progress-fill"
                  style={{ width: `${g.pct}%`, background: g.color }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="glass-l2" style={{ borderRadius: 24, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="micro-label">FAVORITE SHOWCASE</span>
            <button type="button" className="lqd-chip" onClick={() => onNavigate('settings')}>
              Engine Settings
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            {catalog.slice(0, 4).map((a) => (
              <img
                key={a.id}
                src={a.artwork}
                alt={a.title}
                onClick={() => onSelectAnime(a.id)}
                style={{
                  width: '100%',
                  aspectRatio: '2 / 3',
                  objectFit: 'cover',
                  borderRadius: 12,
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SettingsView: React.FC<{
  settings: AppSettings;
  onUpdateSettings: (next: Partial<AppSettings>) => void;
  onResetDemo: () => void;
}> = ({ settings, onUpdateSettings, onResetDemo }) => {
  const [customPreview, setCustomPreview] = useState<string | null>(null);
  const [customAtmo, setCustomAtmo] = useState<ExtractedAtmosphere | null>(null);

  const handleTestImage = async (src: string) => {
    setCustomPreview(src);
    const extracted = await extractArtworkAtmosphere(src, 'azure');
    setCustomAtmo(extracted);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <span className="micro-label">PREFERENCES &amp; LIQUID ENGINE</span>
        <h1 className="headline-lg">Appearance &amp; Liquid AI Engine</h1>
      </div>

      <div className="detail-columns">
        <div className="glass-l2" style={{ borderRadius: 24, padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <span className="micro-label">APPEARANCE &amp; MATERIAL SYSTEM</span>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Theme Mode</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Obsidian Dark or Silk Pearl Light
              </div>
            </div>
            <div className="segmented-pill">
              <button
                type="button"
                className={`seg-item ${settings.theme === 'dark' ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ theme: 'dark' })}
              >
                Obsidian Dark
              </button>
              <button
                type="button"
                className={`seg-item ${settings.theme === 'light' ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ theme: 'light' })}
              >
                Silk Pearl
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Dynamic Poster Aura</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Extract dominant artwork palette on Detail views
              </div>
            </div>
            <button
              type="button"
              className={`lqd-chip ${settings.dynamicAura ? 'selected' : ''}`}
              onClick={() => onUpdateSettings({ dynamicAura: !settings.dynamicAura })}
            >
              {settings.dynamicAura ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Liquid Glass Blur</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Controls backdrop refraction blur radius
              </div>
            </div>
            <div className="chip-row">
              {(['subtle', 'standard', 'expressive'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`lqd-chip ${settings.blurLevel === lvl ? 'selected' : ''}`}
                  onClick={() => onUpdateSettings({ blurLevel: lvl })}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>M3 Expressive Motion</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Organic liquid blobs &amp; spring transitions
              </div>
            </div>
            <button
              type="button"
              className={`lqd-chip ${settings.expressiveMotion ? 'selected' : ''}`}
              onClick={() => onUpdateSettings({ expressiveMotion: !settings.expressiveMotion })}
            >
              {settings.expressiveMotion ? 'Full Spring' : 'Reduced'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Title Language</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                English or Romaji display
              </div>
            </div>
            <div className="chip-row">
              {(['English', 'Romaji'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  className={`lqd-chip ${settings.titleLanguage === lang ? 'selected' : ''}`}
                  onClick={() => onUpdateSettings({ titleLanguage: lang })}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="lqd-btn lqd-btn-outline" onClick={onResetDemo}>
            <RefreshCw size={14} /> Reset Local Watch Progress
          </button>
        </div>

        {/* Live Artwork Color Extractor Lab */}
        <div
          className="glass-l2"
          style={{
            borderRadius: 24,
            padding: 22,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            background: customAtmo ? customAtmo.ambientBg : undefined,
            borderColor: customAtmo ? `${customAtmo.accent}66` : undefined,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} color={customAtmo?.accent ?? 'var(--color-accent-primary)'} />
            <span className="micro-label" style={{ color: customAtmo?.accent }}>
              LIVE ARTWORK COLOR EXTRACTOR LAB
            </span>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)' }}>
            Test pixel-level palette extraction on any bundled anime key visual or upload your own poster:
          </p>

          <div className="chip-row">
            {[
              ['/art/crimson.jpg', 'Crimson'],
              ['/art/azure.jpg', 'Azure'],
              ['/art/verdant.jpg', 'Verdant'],
              ['/art/amber.jpg', 'Amber'],
            ].map(([src, lbl]) => (
              <button
                key={src}
                type="button"
                className="lqd-chip"
                onClick={() => handleTestImage(src)}
              >
                {lbl}
              </button>
            ))}
            <label className="lqd-chip selected" style={{ cursor: 'pointer', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <ImagePlus size={13} /> Upload Image
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const url = URL.createObjectURL(file);
                    handleTestImage(url);
                  }
                }}
              />
            </label>
          </div>

          {customAtmo && customPreview && (
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 4 }}>
              <img
                src={customPreview}
                alt="Custom extraction preview"
                style={{
                  width: 90,
                  height: 120,
                  objectFit: 'cover',
                  borderRadius: 14,
                  border: `1.5px solid ${customAtmo.accent}`,
                }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#F6F8FC' }}>
                  <CheckCircle2 size={13} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} color={customAtmo.accent} />
                  Extracted via {customAtmo.source}
                </div>
                {customAtmo.swatches.map((sw) => (
                  <div key={sw.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                    <span
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: 99,
                        background: sw.hex,
                        border: '1px solid rgba(255,255,255,0.4)',
                      }}
                    />
                    <span style={{ color: '#CBD5E1', flex: 1 }}>{sw.label}</span>
                    <span className="mono" style={{ color: '#F6F8FC' }}>{sw.hex.toUpperCase()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
