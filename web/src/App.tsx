import React, { useEffect, useState } from 'react';
import { Bell, Check, Sparkles, X } from 'lucide-react';
import {
  INITIAL_ANIME_CATALOG,
  INITIAL_HISTORY,
  INITIAL_NOTIFICATIONS,
} from './data/animeCatalog';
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
  ExtractedAtmosphere,
  NotificationItem,
  TabRoute,
  WatchHistoryItem,
  WatchStatus,
} from './types/anime';
import {
  extractArtworkAtmosphere,
  getFallbackAtmosphere,
} from './utils/artworkColorExtractor';

const STORAGE_KEY = 'kairos_liquid_ai_v1';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  dynamicAura: true,
  blurLevel: 'standard',
  expressiveMotion: true,
  autoSync: true,
  titleLanguage: 'English',
};

export function App() {
  const [catalog, setCatalog] = useState<AnimeEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.catalog)) return parsed.catalog;
      }
    } catch {
      // Ignore invalid cache
    }
    return INITIAL_ANIME_CATALOG;
  });

  const [history, setHistory] = useState<WatchHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.history)) return parsed.history;
      }
    } catch {
      // Ignore
    }
    return INITIAL_HISTORY;
  });

  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.settings) return { ...DEFAULT_SETTINGS, ...parsed.settings };
      }
    } catch {
      // Ignore
    }
    return DEFAULT_SETTINGS;
  });

  const [activeTab, setActiveTab] = useState<TabRoute>('home');
  const [selectedAnimeId, setSelectedAnimeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [trackers, setTrackers] = useState([
    { name: 'AniList GraphQL', linked: true, status: 'Connected' },
    { name: 'MyAnimeList', linked: true, status: 'Synced 2m ago' },
    { name: 'Simkl', linked: false, status: 'Tap to link' },
  ]);

  const [atmosphereMap, setAtmosphereMap] = useState<Record<string, ExtractedAtmosphere>>({});

  // Persist user progress & settings locally
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ catalog, history, settings }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [catalog, history, settings]);

  // Apply theme & Liquid Glass blur tokens to document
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

  // Pre-extract pixel atmospheres for all artworks on mount
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      catalog.map(async (anime) => {
        const atmo = await extractArtworkAtmosphere(anime.artwork, anime.atmosphereKey);
        return [anime.id, atmo] as const;
      }),
    ).then((entries) => {
      if (!cancelled) {
        setAtmosphereMap(Object.fromEntries(entries));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [catalog]);

  const selectedAnime = catalog.find((a) => a.id === selectedAnimeId) ?? null;
  const activeAtmosphere: ExtractedAtmosphere = selectedAnime
    ? atmosphereMap[selectedAnime.id] ?? getFallbackAtmosphere(selectedAnime.atmosphereKey)
    : getFallbackAtmosphere('azure');

  const handleUpdateProgress = (animeId: string, watched: number, status: WatchStatus) => {
    setCatalog((prev) =>
      prev.map((a) => {
        if (a.id !== animeId) return a;
        const clamped = Math.max(0, Math.min(a.totalEpisodes, watched));
        const finalStatus: WatchStatus =
          clamped >= a.totalEpisodes ? 'Completed' : status;
        return { ...a, watchedEpisodes: clamped, status: finalStatus };
      }),
    );
    const target = catalog.find((a) => a.id === animeId);
    if (target) {
      setHistory((prev) => [
        {
          id: `h-${Date.now()}`,
          animeId,
          animeTitle: target.title,
          artwork: target.artwork,
          timestamp: 'JUST NOW',
          action: `Updated Episode ${String(watched).padStart(2, '0')} · ${target.title}`,
          detail: settings.autoSync ? 'Synced to AniList & MAL' : 'Saved locally',
        },
        ...prev.slice(0, 14),
      ]);
    }
  };

  const handleQuickAdvance = (animeId: string) => {
    const target = catalog.find((a) => a.id === animeId);
    if (!target) return;
    const next = Math.min(target.totalEpisodes, target.watchedEpisodes + 1);
    handleUpdateProgress(
      animeId,
      next,
      next >= target.totalEpisodes ? 'Completed' : 'Watching',
    );
  };

  const handleToggleCustomList = (animeId: string, listName: string) => {
    setCatalog((prev) =>
      prev.map((a) => {
        if (a.id !== animeId) return a;
        const exists = a.customLists.includes(listName);
        return {
          ...a,
          customLists: exists
            ? a.customLists.filter((l) => l !== listName)
            : [...a.customLists, listName],
        };
      }),
    );
  };

  const handleAddComment = (animeId: string, text: string) => {
    setCatalog((prev) =>
      prev.map((a) => {
        if (a.id !== animeId) return a;
        return {
          ...a,
          comments: [
            {
              id: `cm-${Date.now()}`,
              author: 'Akira_Dev',
              timestamp: 'Just now',
              text,
              likes: 1,
            },
            ...a.comments,
          ],
        };
      }),
    );
  };

  const unreadCount = notifications.filter((n) => n.unread).length;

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
            onBack={() => setSelectedAnimeId(null)}
            onUpdateProgress={handleUpdateProgress}
            onToggleCustomList={handleToggleCustomList}
            onAddComment={handleAddComment}
          />
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeView
                catalog={catalog}
                settings={settings}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
                onQuickAdvance={handleQuickAdvance}
                onToggleCustomList={handleToggleCustomList}
                onOpenOnboarding={() => setShowOnboarding(true)}
              />
            )}
            {activeTab === 'discover' && (
              <DiscoverView
                catalog={catalog}
                settings={settings}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
              />
            )}
            {activeTab === 'search' && (
              <SearchView
                catalog={catalog}
                query={searchQuery}
                onQueryChange={setSearchQuery}
                settings={settings}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
              />
            )}
            {activeTab === 'library' && (
              <LibraryView
                catalog={catalog}
                history={history}
                settings={settings}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
              />
            )}
            {activeTab === 'collections' && (
              <CollectionsView
                onFilterAtmosphere={(key) => {
                  setSearchQuery(key);
                  setActiveTab('search');
                }}
              />
            )}
            {(activeTab === 'stats' || activeTab === 'profile') && (
              <StatsAndProfileView
                catalog={catalog}
                theme={settings.theme}
                onSelectAnime={(id) => setSelectedAnimeId(id)}
                onNavigate={(t) => setActiveTab(t)}
              />
            )}
            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                onUpdateSettings={(next) => setSettings((s) => ({ ...s, ...next }))}
                onResetDemo={() => {
                  setCatalog(INITIAL_ANIME_CATALOG);
                  setHistory(INITIAL_HISTORY);
                  setSettings(DEFAULT_SETTINGS);
                  localStorage.removeItem(STORAGE_KEY);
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
                  onClick={() =>
                    setNotifications((ns) => ns.map((n) => ({ ...n, unread: false })))
                  }
                >
                  Mark all read
                </button>
                <button type="button" onClick={() => setShowNotifs(false)}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="compact-row glass-l2"
                  style={{
                    borderColor: n.unread ? 'var(--color-accent-primary)' : undefined,
                  }}
                  onClick={() => {
                    setNotifications((ns) =>
                      ns.map((x) => (x.id === n.id ? { ...x, unread: false } : x)),
                    );
                    setSelectedAnimeId(n.animeId);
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
              ))}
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
              {trackers.map((t, idx) => (
                <button
                  key={t.name}
                  type="button"
                  className="compact-row glass-l2"
                  style={{
                    justifyContent: 'space-between',
                    borderColor: t.linked ? 'var(--color-accent-primary)' : undefined,
                  }}
                  onClick={() =>
                    setTrackers((prev) =>
                      prev.map((x, i) =>
                        i === idx
                          ? {
                              ...x,
                              linked: !x.linked,
                              status: !x.linked ? 'Connected' : 'Tap to link',
                            }
                          : x,
                      ),
                    )
                  }
                >
                  <strong style={{ fontSize: 14 }}>{t.name}</strong>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: t.linked ? 'var(--color-accent-primary)' : 'var(--color-text-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    {t.linked && <Check size={14} />}
                    {t.status}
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
