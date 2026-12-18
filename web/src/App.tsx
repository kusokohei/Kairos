import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Check, Sparkles, X } from 'lucide-react';
import {
  deleteLibraryEntryApi,
  disconnectProviderApi,
  exportLibraryJsonApi,
  fetchAnimeDetailsApi,
  fetchHomeFeed,
  fetchLibraryApi,
  fetchProvidersStateApi,
  importLibraryJsonApi,
  loginKitsuApi,
  mergeAnimeWithLibrary,
  postAnimeCommentApi,
  resolveConflictApi,
  setConflictPolicyApi,
  startOAuthApi,
  syncAllProvidersApi,
  syncProviderApi,
  upsertLibraryEntryApi,
} from './api/client';
import { AnimeDetailView } from './components/AnimeDetailView';
import { DesktopRail, MobileDock, TopBar } from './components/Navigation';
import {
  CollectionsView,
  DiscoverView,
  HomeView,
  LibraryView,
  SearchView,
  SettingsView,
  StatsAndProfileView,
} from './components/Pages';
import type {
  AnimeEntry,
  AppSettings,
  ConflictPolicy,
  ExtractedAtmosphere,
  NotificationItem,
  ProviderConnectionView,
  SyncConflict,
  TabRoute,
  WatchHistoryItem,
  WatchStatus,
} from './types/anime';
import {
  extractArtworkAtmosphere,
  getFallbackAtmosphere,
} from './utils/artworkColorExtractor';

const SETTINGS_STORAGE_KEY = 'kairos_liquid_settings_v2';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  dynamicAura: true,
  blurLevel: 'standard',
  expressiveMotion: true,
  autoSync: true,
  titleLanguage: 'English',
};

export function App() {
  const [trending, setTrending] = useState<AnimeEntry[]>([]);
  const [popular, setPopular] = useState<AnimeEntry[]>([]);
  const [seasonal, setSeasonal] = useState<AnimeEntry[]>([]);
  const [recommendations, setRecommendations] = useState<AnimeEntry[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [library, setLibrary] = useState<AnimeEntry[]>([]);
  const [history, setHistory] = useState<WatchHistoryItem[]>([]);
  const [providers, setProviders] = useState<ProviderConnectionView[]>([]);
  const [conflictPolicy, setConflictPolicy] = useState<ConflictPolicy>('ask');
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);

  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });

  const [activeTab, setActiveTab] = useState<TabRoute>('home');
  const [selectedAnimeId, setSelectedAnimeId] = useState<string | null>(null);
  const [selectedAnimeDetail, setSelectedAnimeDetail] = useState<AnimeEntry | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(new Set());
  const [atmosphereMap, setAtmosphereMap] = useState<Record<string, ExtractedAtmosphere>>({});

  // Persist visual settings
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  // Apply theme & Liquid Glass blur tokens
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const blurMap = {
      subtle: ['10px', '16px', '24px'],
      standard: ['16px', '28px', '40px'],
      expressive: ['22px', '36px', '52px'],
    }[settings.blurLevel];
    document.documentElement.style.setProperty('--lqd-blur-clear', blurMap[0]);
    document.documentElement.style.setProperty('--lqd-blur-base', blurMap[1]);
    document.documentElement.style.setProperty('--lqd-blur-dense', blurMap[2]);
  }, [settings]);

  const refreshLibraryAndProviders = useCallback(async () => {
    try {
      const [libData, provData] = await Promise.all([
        fetchLibraryApi(),
        fetchProvidersStateApi(),
      ]);
      setLibrary(libData.items.map((r) => mergeAnimeWithLibrary(r.anime, r)));
      setHistory(libData.history);
      setProviders(provData.providers);
      setConflictPolicy(provData.policy);
      setConflicts(provData.conflicts);
    } catch {
      // handled by home error if offline
    }
  }, []);

  const loadInitialData = useCallback(async () => {
    setHomeLoading(true);
    setHomeError(null);
    try {
      const [homeData, libData, provData] = await Promise.all([
        fetchHomeFeed(),
        fetchLibraryApi(),
        fetchProvidersStateApi(),
      ]);
      const libById = new Map(libData.items.map((r) => [r.animeId, r]));
      const overlay = (arr: AnimeEntry[]) =>
        arr.map((a) => mergeAnimeWithLibrary(a, libById.get(a.id)));

      setTrending(overlay(homeData.trending));
      setPopular(overlay(homeData.popular));
      setSeasonal(overlay(homeData.seasonal));
      setRecommendations(overlay(homeData.recommendations));
      setGenres(homeData.genres);
      setLibrary(libData.items.map((r) => mergeAnimeWithLibrary(r.anime, r)));
      setHistory(libData.history);
      setProviders(provData.providers);
      setConflictPolicy(provData.policy);
      setConflicts(provData.conflicts);
    } catch (err) {
      setHomeError((err as Error).message);
    } finally {
      setHomeLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
    const params = new URLSearchParams(window.location.search);
    if (params.get('auth') && params.get('status') === 'connected') {
      setSyncMessage(`Connected ${params.get('auth')?.toUpperCase()} successfully.`);
      setActiveTab('settings');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [loadInitialData]);

  // Fetch full details + enriched artwork whenever an anime is opened
  useEffect(() => {
    if (!selectedAnimeId) {
      setSelectedAnimeDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    fetchAnimeDetailsApi(selectedAnimeId)
      .then((detail) => {
        if (!cancelled) setSelectedAnimeDetail(detail);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedAnimeId]);

  const activeCatalog = useMemo(() => {
    const map = new Map<string, AnimeEntry>();
    for (const a of [...library, ...trending, ...popular, ...seasonal]) {
      if (!map.has(a.id)) map.set(a.id, a);
    }
    return [...map.values()];
  }, [library, trending, popular, seasonal]);

  const selectedAnime =
    selectedAnimeDetail ??
    activeCatalog.find((a) => a.id === selectedAnimeId) ??
    null;

  // Extract pixel atmosphere for the selected anime (and top trending)
  useEffect(() => {
    if (!selectedAnime) return;
    if (atmosphereMap[selectedAnime.id]) return;
    let cancelled = false;
    extractArtworkAtmosphere(selectedAnime.artwork, selectedAnime.atmosphereKey).then((atmo) => {
      if (!cancelled) {
        setAtmosphereMap((prev) => ({ ...prev, [selectedAnime.id]: atmo }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedAnime, atmosphereMap]);

  const activeAtmosphere: ExtractedAtmosphere = selectedAnime
    ? atmosphereMap[selectedAnime.id] ?? getFallbackAtmosphere(selectedAnime.atmosphereKey)
    : getFallbackAtmosphere('azure');

  const handleUpdateEntry = async (
    animeId: string,
    payload: {
      watchedEpisodes?: number;
      status?: WatchStatus;
      personalRating?: number | null;
      isFavourite?: boolean;
      startDate?: string | null;
      finishDate?: string | null;
      notes?: string;
      toggleCustomList?: string;
    },
  ) => {
    const { entry } = await upsertLibraryEntryApi(animeId, {
      ...payload,
      autoPush: settings.autoSync,
    });
    const merged = mergeAnimeWithLibrary(entry.anime, entry);
    setSelectedAnimeDetail((prev) => (prev && prev.id === animeId ? { ...prev, ...merged } : prev));
    await refreshLibraryAndProviders();
  };

  const handleQuickAdvance = async (animeId: string) => {
    const target = activeCatalog.find((a) => a.id === animeId);
    if (!target) return;
    const next = Math.min(target.totalEpisodes, target.watchedEpisodes + 1);
    await handleUpdateEntry(animeId, {
      watchedEpisodes: next,
      status: next >= target.totalEpisodes ? 'Completed' : 'Watching',
    });
  };

  const handleToggleCustomList = async (animeId: string, listName: string) => {
    await handleUpdateEntry(animeId, { toggleCustomList: listName });
  };

  const handleRemoveFromLibrary = async (animeId: string) => {
    await deleteLibraryEntryApi(animeId, settings.autoSync);
    setSelectedAnimeDetail((prev) =>
      prev && prev.id === animeId ? { ...prev, inLibrary: false, watchedEpisodes: 0 } : prev,
    );
    await refreshLibraryAndProviders();
  };

  const handleAddComment = async (animeId: string, text: string) => {
    const comment = await postAnimeCommentApi(animeId, text);
    setSelectedAnimeDetail((prev) =>
      prev && prev.id === animeId ? { ...prev, comments: [comment, ...prev.comments] } : prev,
    );
  };

  // Real notifications derived from airing schedule + sync conflicts
  const notifications: NotificationItem[] = useMemo(() => {
    const list: NotificationItem[] = [];
    for (const c of conflicts) {
      list.push({
        id: `conf-${c.id}`,
        animeId: c.animeId,
        title: `Sync conflict on ${c.animeTitle}`,
        subtitle: `${c.provider.toUpperCase()} vs Local · Tap to resolve in Library`,
        artwork: c.artwork,
        unread: !readNotifIds.has(`conf-${c.id}`),
        category: 'Tracker Sync',
      });
    }
    for (const a of trending.filter((x) => x.nextAiring).slice(0, 4)) {
      list.push({
        id: `air-${a.id}`,
        animeId: a.id,
        title: `${a.title} · ${a.nextAiring}`,
        subtitle: `${a.studio} · ${a.season}`,
        artwork: a.artwork,
        unread: !readNotifIds.has(`air-${a.id}`),
        category: 'Episodes',
      });
    }
    return list;
  }, [conflicts, trending, readNotifIds]);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const connectedCount = providers.filter((p) => p.connected).length;

  return (
    <div
      className={`app-shell ${settings.expressiveMotion ? '' : 'no-motion'}`}
      style={
        selectedAnime && settings.dynamicAura
          ? ({
              '--dyn-accent': activeAtmosphere.accent,
              '--dyn-ambient-bg': activeAtmosphere.ambientBg,
            } as React.CSSProperties)
          : undefined
      }
    >
      <div className="ambient-stage">
        <div className="ambient-blob blob-a" />
        <div className="ambient-blob blob-b" />
      </div>

      <DesktopRail
        activeTab={activeTab}
        onNavigate={(tab) => {
          setSelectedAnimeId(null);
          setActiveTab(tab);
        }}
      />

      <main className="main-viewport">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenSearch={() => {
            setSelectedAnimeId(null);
            setActiveTab('search');
          }}
          onOpenNotifications={() => setShowNotifs(true)}
          unreadCount={unreadCount}
          connectedProvidersCount={connectedCount}
          theme={settings.theme}
          onToggleTheme={() =>
            setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
          }
          onGoHome={() => {
            setSelectedAnimeId(null);
            setActiveTab('home');
          }}
        />

        {selectedAnime ? (
          <AnimeDetailView
            anime={selectedAnime}
            atmosphere={activeAtmosphere}
            dynamicAuraEnabled={settings.dynamicAura}
            loading={detailLoading}
            onBack={() => setSelectedAnimeId(null)}
            onSelectAnime={(id) => setSelectedAnimeId(id)}
            onUpdateEntry={handleUpdateEntry}
            onRemoveFromLibrary={handleRemoveFromLibrary}
            onToggleCustomList={handleToggleCustomList}
            onAddComment={handleAddComment}
          />
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeView
                trending={trending}
                popular={popular}
                seasonal={seasonal}
                recommendations={recommendations}
                library={library}
                loading={homeLoading}
                error={homeError}
                settings={settings}
                onRetry={loadInitialData}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
                onQuickAdvance={handleQuickAdvance}
                onToggleCustomList={handleToggleCustomList}
                onOpenOnboarding={() => setShowOnboarding(true)}
              />
            )}
            {activeTab === 'discover' && (
              <DiscoverView
                initialItems={trending}
                genres={genres}
                settings={settings}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
              />
            )}
            {activeTab === 'search' && (
              <SearchView
                fallbackCatalog={trending}
                genres={genres}
                query={searchQuery}
                onQueryChange={setSearchQuery}
                settings={settings}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
              />
            )}
            {activeTab === 'library' && (
              <LibraryView
                library={library}
                history={history}
                conflicts={conflicts}
                settings={settings}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
                onResolveConflict={async (id, choice) => {
                  await resolveConflictApi(id, choice);
                  await refreshLibraryAndProviders();
                }}
                onExportJson={async () => {
                  const data = await exportLibraryJsonApi();
                  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `kairos-library-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                onImportJson={async (entries) => {
                  await importLibraryJsonApi(entries);
                  await refreshLibraryAndProviders();
                }}
              />
            )}
            {activeTab === 'collections' && (
              <CollectionsView
                onFilterAtmosphere={(genreKey) => {
                  setSearchQuery(genreKey);
                  setActiveTab('search');
                }}
              />
            )}
            {(activeTab === 'stats' || activeTab === 'profile') && (
              <StatsAndProfileView
                library={library}
                providers={providers}
                theme={settings.theme}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
                onNavigate={(t) => setActiveTab(t)}
              />
            )}
            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                providers={providers}
                conflictPolicy={conflictPolicy}
                syncBusy={syncBusy}
                syncMessage={syncMessage}
                onUpdateSettings={(next) => setSettings((s) => ({ ...s, ...next }))}
                onConnectOAuth={async (provider) => {
                  try {
                    const { authorizeUrl } = await startOAuthApi(provider);
                    window.location.href = authorizeUrl;
                  } catch (err) {
                    setSyncMessage((err as Error).message);
                  }
                }}
                onLoginKitsu={async (username, password) => {
                  await loginKitsuApi(username, password);
                  setSyncMessage('Kitsu connected successfully.');
                  await refreshLibraryAndProviders();
                }}
                onDisconnectProvider={async (provider) => {
                  await disconnectProviderApi(provider);
                  setSyncMessage(`Disconnected ${provider.toUpperCase()}.`);
                  await refreshLibraryAndProviders();
                }}
                onSyncProvider={async (provider, direction) => {
                  setSyncBusy(true);
                  setSyncMessage(null);
                  try {
                    const res = await syncProviderApi(provider, direction);
                    setSyncMessage(
                      `${provider.toUpperCase()} ${direction} complete: ${JSON.stringify(res.summary)}`,
                    );
                    await refreshLibraryAndProviders();
                  } catch (err) {
                    setSyncMessage((err as Error).message);
                  } finally {
                    setSyncBusy(false);
                  }
                }}
                onSyncAll={async () => {
                  setSyncBusy(true);
                  setSyncMessage(null);
                  try {
                    await syncAllProvidersApi();
                    setSyncMessage('Synchronization completed across connected providers.');
                    await refreshLibraryAndProviders();
                  } catch (err) {
                    setSyncMessage((err as Error).message);
                  } finally {
                    setSyncBusy(false);
                  }
                }}
                onChangePolicy={async (policy) => {
                  await setConflictPolicyApi(policy);
                  setConflictPolicy(policy);
                }}
              />
            )}
          </>
        )}
      </main>

      <MobileDock
        activeTab={activeTab}
        onNavigate={(tab) => {
          setSelectedAnimeId(null);
          setActiveTab(tab);
        }}
      />

      {/* Notifications Drawer Modal */}
      {showNotifs && (
        <div className="modal-overlay" onClick={() => setShowNotifs(false)}>
          <div className="modal-card glass-l3" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={18} color="var(--color-accent-primary)" />
                <h3 className="title-lg">Notifications</h3>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="lqd-chip"
                  onClick={() => setReadNotifIds(new Set(notifications.map((n) => n.id)))}
                >
                  Mark all read
                </button>
                <button type="button" onClick={() => setShowNotifs(false)}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {notifications.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
                  All caught up! No new simulcast alerts or sync conflicts.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className="compact-row glass-l2"
                    style={{
                      borderColor: n.unread ? 'var(--color-accent-primary)' : undefined,
                    }}
                    onClick={() => {
                      setReadNotifIds((prev) => new Set([...prev, n.id]));
                      if (n.category === 'Tracker Sync') {
                        setSelectedAnimeId(null);
                        setActiveTab('library');
                      } else {
                        setSelectedAnimeId(n.animeId);
                      }
                      setShowNotifs(false);
                    }}
                  >
                    <img
                      src={n.artwork}
                      alt=""
                      style={{ width: 42, height: 42, borderRadius: 10, objectFit: 'cover' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{n.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        {n.subtitle}
                      </div>
                    </div>
                    {n.unread && <span className="live-dot" style={{ background: '#22D3EE' }} />}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Onboarding & Tracker Sync Modal */}
      {showOnboarding && (
        <div className="modal-overlay" onClick={() => setShowOnboarding(false)}>
          <div className="modal-card glass-l3" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="micro-label">SYNC &amp; TASTE ENGINE</span>
              <button type="button" onClick={() => setShowOnboarding(false)}>
                <X size={18} />
              </button>
            </div>
            <h2 className="headline-lg">Every frame sets the atmosphere</h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)' }}>
              Connect your anime trackers and experience artwork-reactive Liquid Glass across mobile and desktop.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {providers.map((p) => (
                <button
                  key={p.provider}
                  type="button"
                  className="compact-row glass-l2"
                  style={{
                    justifyContent: 'space-between',
                    borderColor: p.connected ? 'var(--color-accent-primary)' : undefined,
                  }}
                  onClick={() => {
                    setShowOnboarding(false);
                    setActiveTab('settings');
                  }}
                >
                  <strong style={{ fontSize: 14 }}>{p.displayName}</strong>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: p.connected ? 'var(--color-accent-primary)' : 'var(--color-text-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    {p.connected && <Check size={14} />}
                    {p.connected ? `Connected (${p.externalUsername})` : 'Configure in Settings'}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="lqd-btn lqd-btn-primary"
              onClick={() => setShowOnboarding(false)}
            >
              <Sparkles size={15} /> Enter KAIROS
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
