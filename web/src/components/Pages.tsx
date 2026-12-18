import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Flame,
  Heart,
  ImagePlus,
  Link2,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import {
  fetchDiscoverAnime,
  searchAnimeApi,
} from '../api/client';
import { CURATED_COLLECTIONS } from '../data/animeCatalog';
import type {
  AnimeEntry,
  AppSettings,
  ConflictPolicy,
  ExtractedAtmosphere,
  ProviderConnectionView,
  SyncConflict,
  TabRoute,
  WatchHistoryItem,
  WatchStatus,
} from '../types/anime';
import { extractArtworkAtmosphere } from '../utils/artworkColorExtractor';
import { AnimePosterCard, CompactListRow, ContinueWatchingCard } from './LiquidWidgets';

const LoadingGrid: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div className="poster-grid">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="glass-l2"
        style={{
          aspectRatio: '2 / 3',
          borderRadius: 20,
          opacity: 0.45,
        }}
      />
    ))}
  </div>
);

export const HomeView: React.FC<{
  trending: AnimeEntry[];
  popular: AnimeEntry[];
  seasonal: AnimeEntry[];
  recommendations: AnimeEntry[];
  library: AnimeEntry[];
  loading: boolean;
  error: string | null;
  settings: AppSettings;
  onRetry: () => void;
  onSelectAnime: (id: string) => void;
  onQuickAdvance: (id: string) => void;
  onToggleCustomList: (id: string, list: string) => void;
  onOpenOnboarding: () => void;
}> = ({
  trending,
  popular,
  seasonal,
  recommendations,
  library,
  loading,
  error,
  settings,
  onRetry,
  onSelectAnime,
  onQuickAdvance,
  onToggleCustomList,
  onOpenOnboarding,
}) => {
  const featured = trending[0] ?? popular[0] ?? library[0];
  const continueWatching = useMemo(() => {
    const watching = library.filter((a) => a.status === 'Watching');
    return (watching.length > 0 ? watching : trending).slice(0, 3);
  }, [library, trending]);

  if (loading && !featured) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div className="glass-l2" style={{ height: 320, borderRadius: 28, opacity: 0.5 }} />
        <LoadingGrid count={8} />
      </div>
    );
  }

  if (error && !featured) {
    return (
      <div className="glass-l2" style={{ padding: 28, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
        <span className="micro-label" style={{ color: '#fb7185' }}>CONNECTION ERROR</span>
        <h2 className="headline-lg">Unable to reach KAIROS backend</h2>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)' }}>{error}</p>
        <button type="button" className="lqd-btn lqd-btn-primary" onClick={onRetry}>
          <RefreshCw size={15} /> Retry Connection
        </button>
      </div>
    );
  }

  if (!featured) {
    return (
      <div className="glass-l2" style={{ padding: 28, borderRadius: 24 }}>
        <h2 className="headline-lg">No anime loaded yet</h2>
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
          Start the backend server to fetch live anime from AniList and Kitsu.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div className="home-hero-grid">
        <div className="hero-spotlight" onClick={() => onSelectAnime(featured.id)}>
          <img
            className="hero-img"
            src={featured.bannerImage || featured.artwork}
            alt={featured.title}
          />
          <div className="hero-scrim" />
          <div className="hero-content">
            <span className="micro-label" style={{ color: '#fb7185' }}>
              TRENDING SPOTLIGHT · {featured.studio}
            </span>
            <h1 className="display-hero">{featured.title}</h1>
            <p style={{ margin: 0, fontSize: 14, color: '#CBD5E1', lineHeight: 1.55, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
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
                <Play size={15} fill="currentColor" /> Open Details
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
              {library.filter((a) => a.status === 'Watching').length} WATCHING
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
          <h2 className="headline-lg">Trending Now · Live AniList</h2>
          <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
            Open any title for dynamic artwork atmosphere
          </span>
        </div>
        <div className="poster-grid">
          {trending.slice(0, 8).map((anime) => (
            <AnimePosterCard
              key={anime.id}
              anime={anime}
              onSelect={onSelectAnime}
              titleLang={settings.titleLanguage}
            />
          ))}
        </div>
      </section>

      {seasonal.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2 className="headline-lg">This Season</h2>
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
              {seasonal[0]?.season}
            </span>
          </div>
          <div className="poster-grid">
            {seasonal.slice(0, 8).map((anime) => (
              <AnimePosterCard
                key={anime.id}
                anime={anime}
                onSelect={onSelectAnime}
                titleLang={settings.titleLanguage}
              />
            ))}
          </div>
        </section>
      )}

      {recommendations.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2 className="headline-lg">Acclaimed Recommendations</h2>
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
              Top rated & popular
            </span>
          </div>
          <div className="poster-grid">
            {recommendations.slice(0, 8).map((anime) => (
              <AnimePosterCard
                key={anime.id}
                anime={anime}
                onSelect={onSelectAnime}
                titleLang={settings.titleLanguage}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export const DiscoverView: React.FC<{
  initialItems: AnimeEntry[];
  genres: string[];
  settings: AppSettings;
  onSelectAnime: (id: string) => void;
}> = ({ initialItems, genres, settings, onSelectAnime }) => {
  const [sort, setSort] = useState<'trending' | 'popular' | 'score' | 'newest'>('trending');
  const [seasonFilter, setSeasonFilter] = useState<string>('ALL');
  const [genreFilter, setGenreFilter] = useState<string>('All');
  const [formatFilter, setFormatFilter] = useState<string>('All');
  const [items, setItems] = useState<AnimeEntry[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const [seasonName, yearStr] = seasonFilter === 'ALL' ? [undefined, undefined] : seasonFilter.split(' ');
    fetchDiscoverAnime({
      genre: genreFilter,
      season: seasonName,
      year: yearStr ? Number(yearStr) : undefined,
      format: formatFilter,
      sort,
    })
      .then((res) => {
        if (!cancelled) setItems(res);
      })
      .catch((err) => {
        if (!cancelled) setError((err as Error).message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sort, seasonFilter, genreFilter, formatFilter]);

  const airingNow = useMemo(
    () => items.filter((a) => a.nextAiring).slice(0, 2),
    [items],
  );

  const genreChips = ['All', ...(genres.length ? genres.slice(0, 8) : ['Action', 'Fantasy', 'Sci-Fi', 'Drama', 'Comedy'])];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
        <div>
          <span className="micro-label">LIVE CHARTS &amp; SIMULCAST</span>
          <h1 className="headline-lg">Trending &amp; Seasonal Discovery</h1>
        </div>
        <div className="chip-row">
          {(
            [
              ['trending', 'Trending'],
              ['popular', 'Most Popular'],
              ['score', 'Top Rated'],
              ['newest', 'Newest'],
            ] as const
          ).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              className={`lqd-chip ${sort === val ? 'selected' : ''}`}
              onClick={() => setSort(val)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Live Airing Strip */}
      {airingNow.length > 0 && (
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
            AIRING SCHEDULE · {airingNow.map((a) => `${a.title} (${a.nextAiring})`).join(' · ')}
          </span>
          <span className="micro-label">LIVE SCHEDULE</span>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
        <div className="chip-row">
          {genreChips.map((g) => (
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
            ['SPRING 2026', 'Spring 2026'],
            ['WINTER 2026', 'Winter 2026'],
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

      <div className="chip-row">
        {['All', 'TV', 'MOVIE', 'OVA'].map((f) => (
          <button
            key={f}
            type="button"
            className={`lqd-chip ${formatFilter === f ? 'selected' : ''}`}
            onClick={() => setFormatFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      {error && (
        <div className="glass-l2" style={{ padding: 14, borderRadius: 16, color: '#fb7185', fontSize: 13 }}>
          {error}
        </div>
      )}

      {loading ? (
        <LoadingGrid count={8} />
      ) : items.length === 0 ? (
        <div className="glass-l2" style={{ padding: 28, borderRadius: 20, textAlign: 'center' }}>
          <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
            No anime matched those filters. Try resetting season or genre.
          </p>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
            {items.slice(0, 3).map((anime, idx) => (
              <CompactListRow
                key={anime.id}
                anime={anime}
                rankLabel={`#${String(idx + 1).padStart(2, '0')}`}
                onSelect={onSelectAnime}
              />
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

export const SearchView: React.FC<{
  fallbackCatalog: AnimeEntry[];
  genres: string[];
  query: string;
  onQueryChange: (q: string) => void;
  settings: AppSettings;
  onSelectAnime: (id: string) => void;
}> = ({ fallbackCatalog, genres, query, onQueryChange, settings, onSelectAnime }) => {
  const [genre, setGenre] = useState<string>('All');
  const [format, setFormat] = useState<string>('All');
  const [atmosphere, setAtmosphere] = useState<string>('All');
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [results, setResults] = useState<AnimeEntry[]>(fallbackCatalog);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      searchAnimeApi({
        q: query.trim() || undefined,
        genre,
        format,
        sort: query.trim() ? 'popular' : 'trending',
      })
        .then((res) => setResults(res))
        .catch((err) => setError((err as Error).message))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, genre, format]);

  const filtered = useMemo(() => {
    if (atmosphere === 'All') return results;
    return results.filter((a) => a.atmosphereKey === atmosphere);
  }, [results, atmosphere]);

  const genreList = ['All', ...(genres.length ? genres.slice(0, 7) : ['Action', 'Adventure', 'Sci-Fi', 'Fantasy', 'Drama'])];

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
            {genreList.map((g) => (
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
            {['All', 'TV', 'MOVIE', 'OVA'].map((f) => (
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
              {loading ? 'Searching AniList, Kitsu & MAL...' : `${filtered.length} ${filtered.length === 1 ? 'Result' : 'Results'}`}
              {query && !loading ? ` for "${query}"` : ''}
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

        {/* Search suggestions when typing */}
        {query.trim().length >= 2 && results.length > 0 && (
          <div className="chip-row">
            {results.slice(0, 5).map((sug) => (
              <button
                key={`sug-${sug.id}`}
                type="button"
                className="lqd-chip"
                onClick={() => onSelectAnime(sug.id)}
              >
                {sug.title}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="glass-l2" style={{ padding: 14, borderRadius: 16, color: '#fb7185', fontSize: 13 }}>
            {error}
          </div>
        )}

        {loading ? (
          <LoadingGrid count={8} />
        ) : filtered.length === 0 ? (
          <div className="glass-l2" style={{ padding: 28, borderRadius: 20, textAlign: 'center' }}>
            <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
              No matching anime found across providers.
            </p>
          </div>
        ) : (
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
        )}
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
  library: AnimeEntry[];
  history: WatchHistoryItem[];
  conflicts: SyncConflict[];
  settings: AppSettings;
  onSelectAnime: (id: string) => void;
  onResolveConflict: (conflictId: string, choice: 'keep_local' | 'keep_remote' | 'merge') => void;
  onExportJson: () => void;
  onImportJson: (entries: unknown[]) => void;
}> = ({
  library,
  history,
  conflicts,
  settings,
  onSelectAnime,
  onResolveConflict,
  onExportJson,
  onImportJson,
}) => {
  const [segment, setSegment] = useState<'All' | WatchStatus | 'Favourites' | 'History'>('All');
  const [listTag, setListTag] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'updated' | 'score' | 'title' | 'progress'>('updated');

  const items = useMemo(() => {
    const base = library.filter((a) => {
      const segOk =
        segment === 'All' ||
        segment === 'History' ||
        (segment === 'Favourites' ? Boolean(a.isFavourite) : a.status === segment);
      const tagOk = listTag === 'All' || a.customLists.includes(listTag);
      return segOk && tagOk;
    });
    const copy = [...base];
    if (sortBy === 'score') copy.sort((a, b) => (b.personalRating ?? b.score) - (a.personalRating ?? a.score));
    else if (sortBy === 'title') copy.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortBy === 'progress') copy.sort((a, b) => b.watchedEpisodes - a.watchedEpisodes);
    return copy;
  }, [library, segment, listTag, sortBy]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
        <div>
          <span className="micro-label">UNIFIED ANIME LIBRARY</span>
          <h1 className="headline-lg">My Watchlist &amp; History ({library.length})</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="lqd-chip" onClick={onExportJson}>
            <Download size={13} style={{ marginRight: 5 }} /> Export JSON
          </button>
          <label className="lqd-chip" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Upload size={13} /> Import JSON
            <input
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const parsed = JSON.parse(await f.text());
                  const entries = Array.isArray(parsed) ? parsed : parsed.entries;
                  if (Array.isArray(entries)) onImportJson(entries);
                } catch {
                  // ignore malformed JSON
                }
              }}
            />
          </label>
        </div>
      </div>

      {/* Sync Conflicts Banner */}
      {conflicts.length > 0 && (
        <div className="glass-l2" style={{ padding: 18, borderRadius: 20, borderColor: '#fb7185' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <AlertTriangle size={18} color="#fb7185" />
            <strong style={{ fontSize: 14 }}>
              {conflicts.length} Sync Conflict{conflicts.length > 1 ? 's' : ''} Need Your Decision
            </strong>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {conflicts.map((c) => (
              <div key={c.id} className="compact-row glass-l1" style={{ flexWrap: 'wrap', gap: 12 }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{c.animeTitle} ({c.provider.toUpperCase()})</div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                    Local: {c.localSnapshot.status} · EP {c.localSnapshot.watchedEpisodes} | Remote: {c.remoteSnapshot.status} · EP {c.remoteSnapshot.watchedEpisodes}
                  </div>
                </div>
                <div className="chip-row">
                  <button type="button" className="lqd-chip selected" onClick={() => onResolveConflict(c.id, 'keep_local')}>
                    Keep Local
                  </button>
                  <button type="button" className="lqd-chip" onClick={() => onResolveConflict(c.id, 'keep_remote')}>
                    Use {c.provider.toUpperCase()}
                  </button>
                  <button type="button" className="lqd-chip" onClick={() => onResolveConflict(c.id, 'merge')}>
                    Merge (Max EP)
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="segmented-pill" style={{ flexWrap: 'wrap' }}>
        {(['All', 'Watching', 'Completed', 'Planning to Watch', 'On Hold', 'Dropped', 'Favourites', 'History'] as const).map((seg) => (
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

      {segment === 'History' ? (
        history.length === 0 ? (
          <div className="glass-l2" style={{ padding: 28, borderRadius: 20, textAlign: 'center', color: 'var(--color-text-muted)' }}>
            No tracking activity recorded yet.
          </div>
        ) : (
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
        )
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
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
            <div className="chip-row">
              {(
                [
                  ['updated', 'Recent'],
                  ['score', 'Rating'],
                  ['progress', 'Episodes'],
                  ['title', 'A-Z'],
                ] as const
              ).map(([sVal, sLbl]) => (
                <button
                  key={sVal}
                  type="button"
                  className={`lqd-chip ${sortBy === sVal ? 'selected' : ''}`}
                  onClick={() => setSortBy(sVal)}
                >
                  {sLbl}
                </button>
              ))}
            </div>
          </div>

          {items.length === 0 ? (
            <div className="glass-l2" style={{ padding: 28, borderRadius: 20, textAlign: 'center', color: 'var(--color-text-muted)' }}>
              Your {segment === 'All' ? 'library' : segment} list is empty. Open any anime from Home, Discover, or Search to start tracking.
            </div>
          ) : (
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
          )}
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
          onClick={() => onFilterAtmosphere(col.filterGenre)}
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
              Explore {col.filterGenre} →
            </span>
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const StatsAndProfileView: React.FC<{
  library: AnimeEntry[];
  providers: ProviderConnectionView[];
  theme: 'dark' | 'light';
  onSelectAnime: (id: string) => void;
  onNavigate: (tab: TabRoute) => void;
}> = ({ library, providers, theme, onSelectAnime, onNavigate }) => {
  const totalEpisodes = library.reduce((s, a) => s + a.watchedEpisodes, 0);
  const completedCount = library.filter((a) => a.status === 'Completed').length;
  const ratedEntries = library.filter((a) => (a.personalRating ?? 0) > 0);
  const meanScore =
    ratedEntries.length > 0
      ? ratedEntries.reduce((s, a) => s + (a.personalRating ?? 0), 0) / ratedEntries.length
      : library.reduce((s, a) => s + a.score, 0) / Math.max(1, library.length);
  const daysWatched = ((totalEpisodes * 24) / 60 / 24).toFixed(1);

  const statPalette =
    theme === 'light'
      ? ['#0891B2', '#059669', '#B45309', '#E11D48']
      : ['#22D3EE', '#6EE7B7', '#FCD34D', '#FB7185'];

  const genreCounts = useMemo(() => {
    const map = new Map<string, number>();
    library.forEach((a) =>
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
  }, [library, theme]);

  const connectedNames = providers.filter((p) => p.connected).map((p) => p.displayName);
  const favs = library.filter((a) => a.isFavourite);
  const showcase = (favs.length > 0 ? favs : library).slice(0, 4);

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
            alt="Kairos User"
            style={{
              width: 68,
              height: 68,
              borderRadius: 999,
              objectFit: 'cover',
              border: '2px solid var(--color-accent-primary)',
            }}
          />
          <div>
            <h1 className="headline-lg">Kairos_User</h1>
            <span style={{ fontSize: 13, color: 'var(--color-accent-primary)' }}>
              {connectedNames.length > 0
                ? `Synced: ${connectedNames.join(' · ')}`
                : 'Local Unified Library (Connect trackers in Settings)'}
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
          {genreCounts.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
              Add anime to your library to compute live genre affinity.
            </p>
          ) : (
            genreCounts.map((g) => (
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
            ))
          )}
        </div>

        <div className="glass-l2" style={{ borderRadius: 24, padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="micro-label">
              <Heart size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              FAVORITE SHOWCASE
            </span>
            <button type="button" className="lqd-chip" onClick={() => onNavigate('settings')}>
              Sync & Settings
            </button>
          </div>
          {showcase.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
              Mark anime as favourite or add entries to feature them here.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
              {showcase.map((a) => (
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
          )}
        </div>
      </div>
    </div>
  );
};

export const SettingsView: React.FC<{
  settings: AppSettings;
  providers: ProviderConnectionView[];
  conflictPolicy: ConflictPolicy;
  syncBusy: boolean;
  syncMessage: string | null;
  onUpdateSettings: (next: Partial<AppSettings>) => void;
  onConnectOAuth: (provider: 'anilist' | 'mal') => void;
  onLoginKitsu: (username: string, password: string) => Promise<void>;
  onDisconnectProvider: (provider: 'anilist' | 'mal' | 'kitsu') => void;
  onSyncProvider: (provider: 'anilist' | 'mal' | 'kitsu', direction: 'import' | 'export' | 'bidirectional') => void;
  onSyncAll: () => void;
  onChangePolicy: (policy: ConflictPolicy) => void;
}> = ({
  settings,
  providers,
  conflictPolicy,
  syncBusy,
  syncMessage,
  onUpdateSettings,
  onConnectOAuth,
  onLoginKitsu,
  onDisconnectProvider,
  onSyncProvider,
  onSyncAll,
  onChangePolicy,
}) => {
  const [customPreview, setCustomPreview] = useState<string | null>(null);
  const [customAtmo, setCustomAtmo] = useState<ExtractedAtmosphere | null>(null);
  const [kitsuUser, setKitsuUser] = useState('');
  const [kitsuPass, setKitsuPass] = useState('');
  const [kitsuErr, setKitsuErr] = useState<string | null>(null);

  const handleTestImage = async (src: string) => {
    setCustomPreview(src);
    const extracted = await extractArtworkAtmosphere(src, 'azure');
    setCustomAtmo(extracted);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <span className="micro-label">SYNC PROVIDERS &amp; LIQUID ENGINE</span>
        <h1 className="headline-lg">Trackers, Sync &amp; Liquid AI Engine</h1>
      </div>

      {/* Connected Providers & Sync Controls */}
      <div className="glass-l2" style={{ borderRadius: 24, padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <span className="micro-label">CROSS-PLATFORM ANIME SYNC</span>
            <h2 className="title-lg" style={{ marginTop: 4 }}>AniList · MyAnimeList · Kitsu</h2>
          </div>
          <button
            type="button"
            className="lqd-btn lqd-btn-primary"
            disabled={syncBusy}
            onClick={onSyncAll}
          >
            <RefreshCw size={14} /> {syncBusy ? 'Syncing...' : 'Sync All Connected'}
          </button>
        </div>

        {syncMessage && (
          <div className="glass-l1" style={{ padding: '10px 14px', borderRadius: 12, fontSize: 12, color: 'var(--color-accent-primary)' }}>
            {syncMessage}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 13 }}>Conflict Source-of-Truth Policy</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
              Never silently overwrite diverging progress
            </div>
          </div>
          <div className="chip-row">
            {(
              [
                ['ask', 'Ask Me'],
                ['prefer_local', 'Prefer KAIROS'],
                ['prefer_remote', 'Prefer Provider'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={`lqd-chip ${conflictPolicy === val ? 'selected' : ''}`}
                onClick={() => onChangePolicy(val)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 14 }}>
          {providers.map((p) => (
            <div key={p.provider} className="glass-l1" style={{ padding: 16, borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 15 }}>{p.displayName}</strong>
                <span
                  className="lqd-chip"
                  style={{
                    borderColor: p.connected ? '#6ee7b7' : undefined,
                    color: p.connected ? '#6ee7b7' : 'var(--color-text-muted)',
                  }}
                >
                  {p.connected ? `✓ ${p.externalUsername || 'Connected'}` : p.status}
                </span>
              </div>

              <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                Last Sync: {p.lastSyncAt ? new Date(p.lastSyncAt).toLocaleString() : 'Never'}
              </div>

              {p.missingEnvVars.length > 0 && (
                <div style={{ fontSize: 11, color: '#fcd34d' }}>
                  Configure {p.missingEnvVars.join(', ')} in <code>backend/.env</code> to enable user OAuth.
                </div>
              )}

              {p.connected ? (
                <div className="chip-row">
                  <button type="button" className="lqd-chip selected" disabled={syncBusy} onClick={() => onSyncProvider(p.provider, 'bidirectional')}>
                    Sync Now
                  </button>
                  <button type="button" className="lqd-chip" disabled={syncBusy} onClick={() => onSyncProvider(p.provider, 'import')}>
                    Import
                  </button>
                  <button type="button" className="lqd-chip" disabled={syncBusy} onClick={() => onSyncProvider(p.provider, 'export')}>
                    Export
                  </button>
                  <button
                    type="button"
                    className="lqd-chip"
                    style={{ color: '#fb7185' }}
                    onClick={() => onDisconnectProvider(p.provider)}
                  >
                    <Unlink size={12} style={{ marginRight: 4 }} /> Disconnect
                  </button>
                </div>
              ) : p.provider === 'kitsu' ? (
                <form
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setKitsuErr(null);
                    try {
                      await onLoginKitsu(kitsuUser, kitsuPass);
                      setKitsuPass('');
                    } catch (err) {
                      setKitsuErr((err as Error).message);
                    }
                  }}
                >
                  <input
                    type="text"
                    placeholder="Kitsu email or username"
                    value={kitsuUser}
                    onChange={(e) => setKitsuUser(e.target.value)}
                    className="glass-l2"
                    style={{ borderRadius: 10, padding: '7px 10px', fontSize: 12 }}
                  />
                  <input
                    type="password"
                    placeholder="Kitsu password (used once for OAuth token)"
                    value={kitsuPass}
                    onChange={(e) => setKitsuPass(e.target.value)}
                    className="glass-l2"
                    style={{ borderRadius: 10, padding: '7px 10px', fontSize: 12 }}
                  />
                  {kitsuErr && <div style={{ fontSize: 11, color: '#fb7185' }}>{kitsuErr}</div>}
                  <button type="submit" className="lqd-btn lqd-btn-primary" style={{ padding: '7px 12px', fontSize: 12 }}>
                    <Link2 size={13} /> Connect Kitsu
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  className="lqd-btn lqd-btn-primary"
                  disabled={!p.configured}
                  style={{ padding: '8px 14px', fontSize: 12 }}
                  onClick={() => onConnectOAuth(p.provider as 'anilist' | 'mal')}
                >
                  <Link2 size={13} /> Connect {p.displayName} OAuth
                </button>
              )}
            </div>
          ))}
        </div>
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
              <div style={{ fontWeight: 700, fontSize: 14 }}>Auto-Push Progress Updates</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Push episode updates immediately to connected trackers
              </div>
            </div>
            <button
              type="button"
              className={`lqd-chip ${settings.autoSync ? 'selected' : ''}`}
              onClick={() => onUpdateSettings({ autoSync: !settings.autoSync })}
            >
              {settings.autoSync ? 'Enabled' : 'Manual Only'}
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
