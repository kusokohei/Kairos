import React from 'react';
import {
  BarChart3,
  Bell,
  Bookmark,
  Compass,
  FolderKanban,
  Home,
  Moon,
  Search,
  Settings,
  Sun,
  User,
} from 'lucide-react';
import type { TabRoute } from '../types/anime';

export const DesktopRail: React.FC<{
  activeTab: TabRoute;
  onNavigate: (tab: TabRoute) => void;
}> = ({ activeTab, onNavigate }) => {
  const items: Array<{ id: TabRoute; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home size={19} /> },
    { id: 'discover', label: 'Discover', icon: <Compass size={19} /> },
    { id: 'search', label: 'Search', icon: <Search size={19} /> },
    { id: 'library', label: 'Library', icon: <Bookmark size={19} /> },
    { id: 'collections', label: 'Collections', icon: <FolderKanban size={19} /> },
    { id: 'stats', label: 'Stats', icon: <BarChart3 size={19} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={19} /> },
  ];

  return (
    <aside className="desktop-rail glass-l3" aria-label="Primary Navigation">
      <img
        src="/art/avatar.jpg"
        alt="Akira_Dev"
        title="Profile"
        className="rail-avatar"
        onClick={() => onNavigate('profile')}
      />
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          title={item.label}
          className={`rail-btn ${activeTab === item.id ? 'active' : ''}`}
          onClick={() => onNavigate(item.id)}
        >
          {item.icon}
        </button>
      ))}
    </aside>
  );
};

export const TopBar: React.FC<{
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  unreadCount: number;
  connectedProvidersCount?: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onGoHome: () => void;
}> = ({
  searchQuery,
  onSearchChange,
  onOpenSearch,
  onOpenNotifications,
  unreadCount,
  connectedProvidersCount = 0,
  theme,
  onToggleTheme,
  onGoHome,
}) => (
  <header className="topbar">
    <button type="button" className="brand-mark" onClick={onGoHome}>
      <span className="brand-gem">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path d="M6 4.5L19 12L6 19.5V4.5Z" fill="#22D3EE" />
          <circle cx="19" cy="6" r="2.5" fill="#FB7185" />
        </svg>
      </span>
      <span>KAIROS</span>
    </button>

    <div className="search-pill glass-l2" onClick={onOpenSearch}>
      <Search size={16} color="var(--color-text-muted)" />
      <input
        type="text"
        value={searchQuery}
        placeholder="Search anime, studio, genre, atmosphere..."
        onChange={(e) => {
          onSearchChange(e.target.value);
          onOpenSearch();
        }}
      />
    </div>

    <div className="topbar-actions">
      <div className="status-pill glass-l1">
        <span className="live-dot" />
        <span>
          {connectedProvidersCount > 0
            ? `${connectedProvidersCount} Tracker${connectedProvidersCount > 1 ? 's' : ''} Synced`
            : 'AniList · Kitsu Live'}
        </span>
      </div>
      <button
        type="button"
        className="circle-glass-btn glass-l1"
        title="Toggle Obsidian Dark / Silk Pearl Light"
        onClick={onToggleTheme}
      >
        {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
      </button>
      <button
        type="button"
        className="circle-glass-btn glass-l1"
        title="Notifications"
        onClick={onOpenNotifications}
      >
        <Bell size={17} />
        {unreadCount > 0 && <span className="unread-badge" />}
      </button>
    </div>
  </header>
);

export const MobileDock: React.FC<{
  activeTab: TabRoute;
  onNavigate: (tab: TabRoute) => void;
}> = ({ activeTab, onNavigate }) => {
  const dockItems: Array<{ id: TabRoute; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home size={18} /> },
    { id: 'discover', label: 'Anime', icon: <Compass size={18} /> },
    { id: 'search', label: 'Search', icon: <Search size={18} /> },
    { id: 'library', label: 'Library', icon: <Bookmark size={18} /> },
    { id: 'stats', label: 'Stats', icon: <User size={18} /> },
  ];

  return (
    <nav className="mobile-dock glass-l3" aria-label="Mobile Navigation">
      {dockItems.map((it) => (
        <button
          key={it.id}
          type="button"
          className={`dock-item ${activeTab === it.id ? 'active' : ''}`}
          onClick={() => onNavigate(it.id)}
        >
          {it.icon}
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  );
};
