import React, { useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  Edit3,
  Heart,
  Info,
  MessageSquare,
  Play,
  Send,
  Share2,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import type { AnimeEntry, DetailTab, ExtractedAtmosphere, WatchStatus } from '../types/anime';
import { ScallopedScoreBadge, WavyProgressBar } from './LiquidWidgets';

export const AnimeDetailView: React.FC<{
  anime: AnimeEntry;
  atmosphere: ExtractedAtmosphere;
  dynamicAuraEnabled: boolean;
  onBack: () => void;
  onUpdateProgress: (animeId: string, watched: number, status: WatchStatus) => void;
  onToggleCustomList: (animeId: string, listName: string) => void;
  onAddComment: (animeId: string, text: string) => void;
}> = ({
  anime,
  atmosphere,
  dynamicAuraEnabled,
  onBack,
  onUpdateProgress,
  onToggleCustomList,
  onAddComment,
}) => {
  const [detailTab, setDetailTab] = useState<DetailTab>('info');
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [draftWatched, setDraftWatched] = useState(anime.watchedEpisodes);
  const [draftStatus, setDraftStatus] = useState<WatchStatus>(anime.status);
  const [playingEp, setPlayingEp] = useState<number | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [sharedToast, setSharedToast] = useState(false);

  const effectiveAccent = dynamicAuraEnabled ? atmosphere.accent : 'var(--color-accent-primary)';
  const effectiveBg = dynamicAuraEnabled ? atmosphere.ambientBg : 'var(--color-bg-canvas)';
  const nextEp = Math.min(anime.totalEpisodes, anime.watchedEpisodes + 1);

  const openEditor = () => {
    setDraftWatched(anime.watchedEpisodes);
    setDraftStatus(anime.status);
    setShowProgressModal(true);
  };

  const handleShare = () => {
    setSharedToast(true);
    setTimeout(() => setSharedToast(false), 2200);
  };

  return (
    <section
      className="detail-root"
      style={
        {
          '--dyn-ambient-bg': effectiveBg,
          '--dyn-ambient-surface': atmosphere.ambientSurface,
          '--dyn-accent': effectiveAccent,
          '--dyn-accent-soft': atmosphere.accentSoft,
          '--dyn-on-accent': atmosphere.onAccent,
        } as React.CSSProperties
      }
    >
      {/* Dynamic Artwork Backdrop + Diffused Scrim */}
      <div className="detail-backdrop">
        <img src={anime.artwork} alt="" />
        <div
          className="detail-backdrop-scrim"
          style={{
            background: `radial-gradient(circle at 72% 16%, rgba(${atmosphere.glowRgb}, 0.34), transparent 55%), linear-gradient(180deg, rgba(6,8,14,0.2) 0%, ${effectiveBg} 96%)`,
          }}
        />
      </div>

      <div className="detail-inner">
        {/* Top Floating Controls */}
        <div className="detail-top-actions">
          <button
            type="button"
            className="circle-glass-btn glass-l1"
            onClick={onBack}
            title="Back"
            style={{ color: '#F6F8FC', borderColor: `${effectiveAccent}55` }}
          >
            <ArrowLeft size={18} />
          </button>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {sharedToast && (
              <span
                className="glass-l2"
                style={{
                  padding: '7px 14px',
                  borderRadius: 999,
                  fontSize: 12,
                  color: effectiveAccent,
                }}
              >
                Link copied!
              </span>
            )}
            <button
              type="button"
              className="circle-glass-btn glass-l1"
              onClick={handleShare}
              title="Share"
              style={{ color: '#F6F8FC' }}
            >
              <Share2 size={16} />
            </button>
            <button
              type="button"
              className="circle-glass-btn glass-l1"
              onClick={openEditor}
              title="Edit Progress"
              style={{ color: '#F6F8FC' }}
            >
              <Edit3 size={16} />
            </button>
            <button
              type="button"
              className="circle-glass-btn glass-l1"
              onClick={onBack}
              title="Close"
              style={{ color: '#F6F8FC' }}
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Hero Row: Poster + Identity + Scalloped Rating Badge */}
        <div className="detail-hero-row">
          <img
            className="detail-poster"
            src={anime.artwork}
            alt={anime.title}
            style={{ borderColor: effectiveAccent }}
          />

          <div className="detail-meta-col">
            <div className="detail-pills-row">
              <span
                className="glass-l1"
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  color: effectiveAccent,
                  borderColor: `${effectiveAccent}55`,
                }}
              >
                {anime.studio}
              </span>
              <span
                className="glass-l1"
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 600,
                  color: '#F6F8FC',
                }}
              >
                ● {anime.airingStatus}
              </span>
              <span
                className="glass-l1 mono"
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  fontSize: 11,
                  color: '#C5CFE3',
                }}
              >
                {anime.season}
              </span>
            </div>

            <h1 className="display-hero" style={{ color: '#F6F8FC' }}>
              {anime.title}
            </h1>
            <div style={{ fontSize: 13, color: '#C5CFE3' }}>{anime.nativeTitle}</div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
              <button
                type="button"
                className="lqd-btn lqd-btn-primary"
                style={
                  {
                    '--btn-accent': effectiveAccent,
                    '--btn-on-accent': atmosphere.onAccent,
                  } as React.CSSProperties
                }
                onClick={() => {
                  setPlayingEp(nextEp);
                  setDetailTab('watch');
                }}
              >
                <Play size={15} fill="currentColor" />
                {anime.watchedEpisodes >= anime.totalEpisodes
                  ? 'Rewatch Ep 01'
                  : `Watch Ep ${String(nextEp).padStart(2, '0')}`}
              </button>

              <button
                type="button"
                className="lqd-btn glass-l2"
                style={{
                  color: '#F6F8FC',
                  borderColor: `${effectiveAccent}55`,
                }}
                onClick={openEditor}
              >
                <CheckCircle2 size={15} color={effectiveAccent} />
                {anime.status.toUpperCase()}
              </button>

              <button
                type="button"
                className="lqd-btn glass-l1"
                style={{ color: '#F6F8FC' }}
                onClick={() => onToggleCustomList(anime.id, 'Priority')}
              >
                <BookmarkPlus size={15} color={effectiveAccent} />
                {anime.customLists.includes('Priority') ? 'In Priority List' : 'Custom List'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <ScallopedScoreBadge score={anime.score} accent={effectiveAccent} size={74} />
            <span style={{ fontSize: 11, color: '#C5CFE3', fontWeight: 600 }}>
              {anime.score >= 9 ? 'Masterpiece' : 'Acclaimed'}
            </span>
          </div>
        </div>

        {/* Live Extracted Artwork Palette Telemetry Strip */}
        <div
          className="detail-card"
          style={{
            marginBottom: 20,
            padding: '12px 18px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={15} color={effectiveAccent} />
            <span style={{ fontSize: 12, fontWeight: 700, color: '#F6F8FC' }}>
              Artwork-Extracted Atmosphere
            </span>
            <span
              className="mono"
              style={{ fontSize: 11, color: 'var(--color-text-muted)' }}
            >
              ({atmosphere.source === 'pixel-canvas' ? 'Canvas Pixel Quantizer' : 'Seed Palette'})
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {atmosphere.swatches.map((sw) => (
              <div
                key={sw.label}
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}
              >
                <span
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 99,
                    background: sw.hex,
                    border: '1px solid rgba(255,255,255,0.45)',
                  }}
                />
                <span className="mono" style={{ color: '#F6F8FC' }}>
                  {sw.hex.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        {detailTab === 'info' && (
          <div className="detail-columns">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <WavyProgressBar
                watched={anime.watchedEpisodes}
                total={anime.totalEpisodes}
                accent={effectiveAccent}
                onAdjust={openEditor}
              />

              <div className="detail-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span className="micro-label" style={{ color: effectiveAccent }}>
                  SYNOPSIS
                </span>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65, color: '#E2E8F0' }}>
                  {anime.synopsis}
                </p>
                <div className="chip-row" style={{ marginTop: 6 }}>
                  {anime.genres.map((g) => (
                    <span
                      key={g}
                      className="lqd-chip"
                      style={{
                        borderColor: `${effectiveAccent}44`,
                        color: '#F6F8FC',
                      }}
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>

              <div className="detail-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <span className="micro-label" style={{ color: effectiveAccent }}>
                  FEATURED CAST & STAFF
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  {anime.cast.map((c) => (
                    <div key={c.name} className="telemetry-tile">
                      <strong style={{ fontSize: 13, color: '#F6F8FC' }}>{c.character}</strong>
                      <span style={{ fontSize: 12, color: effectiveAccent }}>{c.name}</span>
                      <span style={{ fontSize: 11, color: '#94A3B8' }}>{c.role}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Telemetry & Rankings Bento (inspired by Figma + Reference screenshot) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="detail-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <ScallopedScoreBadge score={anime.score} accent={effectiveAccent} size={56} />
                  <div>
                    <div style={{ fontSize: 11, color: '#94A3B8' }}>Score</div>
                    <div style={{ fontSize: 17, fontWeight: 700, color: '#F6F8FC' }}>
                      {anime.score >= 9 ? 'Masterpiece' : 'Highly Acclaimed'}
                    </div>
                    <div style={{ fontSize: 12, color: '#CBD5E1' }}>{anime.popularityLabel}</div>
                  </div>
                </div>

                <div className="telemetry-bento">
                  <div className="telemetry-tile">
                    <span style={{ fontSize: 10, color: '#94A3B8', fontWeight: 700 }}>
                      HIGHEST RATED
                    </span>
                    <strong className="mono" style={{ fontSize: 16, color: effectiveAccent }}>
                      #{anime.ratedRank} All Time
                    </strong>
                  </div>
                  <div className="telemetry-tile">
                    <span style={{ fontSize: 10, color: '#94A3B8', fontWeight: 700 }}>
                      MOST POPULAR
                    </span>
                    <strong className="mono" style={{ fontSize: 16, color: '#FCD34D' }}>
                      #{anime.popularityRank} All Time
                    </strong>
                  </div>
                  <div className="telemetry-tile">
                    <span style={{ fontSize: 10, color: '#94A3B8', fontWeight: 700 }}>
                      DURATION
                    </span>
                    <strong style={{ fontSize: 14, color: '#F6F8FC' }}>{anime.duration}</strong>
                  </div>
                  <div className="telemetry-tile">
                    <span style={{ fontSize: 10, color: '#94A3B8', fontWeight: 700 }}>
                      SEASON
                    </span>
                    <strong style={{ fontSize: 14, color: '#F6F8FC' }}>{anime.season}</strong>
                  </div>
                  <div className="telemetry-tile">
                    <span style={{ fontSize: 10, color: '#94A3B8', fontWeight: 700 }}>
                      SOURCE
                    </span>
                    <strong style={{ fontSize: 14, color: '#F6F8FC' }}>{anime.source}</strong>
                  </div>
                  <div className="telemetry-tile">
                    <span style={{ fontSize: 10, color: '#94A3B8', fontWeight: 700 }}>
                      EPISODES
                    </span>
                    <strong className="mono" style={{ fontSize: 14, color: '#F6F8FC' }}>
                      {anime.totalEpisodes}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="detail-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span className="micro-label" style={{ color: effectiveAccent }}>
                  CUSTOM LISTS
                </span>
                <div className="chip-row">
                  {['Priority', 'Weekend Binge', 'Sakuga Essentials', 'Atmospheric Fantasy'].map(
                    (listName) => {
                      const active = anime.customLists.includes(listName);
                      return (
                        <button
                          key={listName}
                          type="button"
                          className={`lqd-chip ${active ? 'selected' : ''}`}
                          style={
                            active
                              ? {
                                  borderColor: effectiveAccent,
                                  color: effectiveAccent,
                                  background: atmosphere.accentSoft,
                                }
                              : undefined
                          }
                          onClick={() => onToggleCustomList(anime.id, listName)}
                        >
                          {active ? '✓ ' : '+ '}
                          {listName}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'episodes' && (
          <div className="detail-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="micro-label" style={{ color: effectiveAccent }}>
                EPISODE GUIDE ({anime.watchedEpisodes}/{anime.totalEpisodes} WATCHED)
              </span>
              <button
                type="button"
                className="lqd-chip selected"
                style={{ borderColor: effectiveAccent, color: effectiveAccent }}
                onClick={() => onUpdateProgress(anime.id, nextEp, nextEp >= anime.totalEpisodes ? 'Completed' : 'Watching')}
              >
                + Mark Ep {nextEp} Watched
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
              {anime.episodes.map((ep) => {
                const watched = ep.number <= anime.watchedEpisodes;
                return (
                  <div
                    key={ep.number}
                    className="telemetry-tile"
                    style={{
                      cursor: 'pointer',
                      borderColor: watched ? `${effectiveAccent}66` : 'rgba(255,255,255,0.1)',
                      background: watched ? atmosphere.accentSoft : 'rgba(255,255,255,0.04)',
                      gap: 6,
                    }}
                    onClick={() => {
                      setPlayingEp(ep.number);
                      setDetailTab('watch');
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: effectiveAccent }}>
                        EP {String(ep.number).padStart(2, '0')}
                      </span>
                      <span style={{ fontSize: 11, color: watched ? '#6ee7b7' : '#94A3B8' }}>
                        {watched ? '✓ Watched' : ep.duration}
                      </span>
                    </div>
                    <strong style={{ fontSize: 13, color: '#F6F8FC' }}>{ep.title}</strong>
                    <span style={{ fontSize: 11, color: '#CBD5E1' }}>{ep.synopsis}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {detailTab === 'watch' && (
          <div className="detail-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                position: 'relative',
                borderRadius: 20,
                overflow: 'hidden',
                aspectRatio: '16 / 7.5',
                border: `1px solid ${effectiveAccent}66`,
                background: '#05070c',
              }}
            >
              <img
                src={anime.artwork}
                alt={anime.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.65 }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: `radial-gradient(circle, rgba(${atmosphere.glowRgb}, 0.25), rgba(6,8,14,0.82))`,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 12,
                  padding: 20,
                  textAlign: 'center',
                }}
              >
                <span className="micro-label" style={{ color: effectiveAccent }}>
                  LIQUID STREAM STAGE · 1080P HDR10
                </span>
                <h2 className="headline-lg" style={{ color: '#F6F8FC' }}>
                  {anime.title} — Episode {String(playingEp ?? nextEp).padStart(2, '0')}
                </h2>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="lqd-btn lqd-btn-primary"
                    style={
                      {
                        '--btn-accent': effectiveAccent,
                        '--btn-on-accent': atmosphere.onAccent,
                      } as React.CSSProperties
                    }
                    onClick={() => {
                      const epNum = playingEp ?? nextEp;
                      const nextWatched = Math.max(anime.watchedEpisodes, epNum);
                      onUpdateProgress(
                        anime.id,
                        nextWatched,
                        nextWatched >= anime.totalEpisodes ? 'Completed' : 'Watching',
                      );
                    }}
                  >
                    <CheckCircle2 size={15} />
                    Complete & Sync Ep {String(playingEp ?? nextEp).padStart(2, '0')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'comments' && (
          <div className="detail-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <span className="micro-label" style={{ color: effectiveAccent }}>
              COMMUNITY & WATCH NOTES ({anime.comments.length})
            </span>

            <form
              style={{ display: 'flex', gap: 10 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!commentInput.trim()) return;
                onAddComment(anime.id, commentInput.trim());
                setCommentInput('');
              }}
            >
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Share a note or episode reaction..."
                className="glass-l1"
                style={{
                  flex: 1,
                  borderRadius: 999,
                  padding: '10px 16px',
                  fontSize: 13,
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                className="lqd-btn lqd-btn-primary"
                style={
                  {
                    '--btn-accent': effectiveAccent,
                    '--btn-on-accent': atmosphere.onAccent,
                  } as React.CSSProperties
                }
              >
                <Send size={14} /> Post
              </button>
            </form>

            {anime.comments.length === 0 ? (
              <p style={{ color: '#94A3B8', fontSize: 13, margin: 0 }}>
                No comments yet. Start the discussion for {anime.title}.
              </p>
            ) : (
              anime.comments.map((cm) => (
                <div key={cm.id} className="telemetry-tile" style={{ gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <strong style={{ color: effectiveAccent }}>{cm.author}</strong>
                    <span style={{ color: '#94A3B8' }}>{cm.timestamp}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: '#F6F8FC' }}>{cm.text}</p>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#94A3B8' }}>
                    <Heart size={12} color={effectiveAccent} /> {cm.likes}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Floating Liquid Detail Switcher (Info / Episodes / Watch / Comments) */}
        <div className="detail-floating-switcher glass-l3">
          {(
            [
              ['info', 'Info', <Info key="i" size={15} />],
              ['episodes', 'Episodes', <Tv key="e" size={15} />],
              ['watch', 'Watch', <Play key="w" size={15} />],
              ['comments', 'Comments', <MessageSquare key="c" size={15} />],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              className={`switcher-tab ${detailTab === id ? 'active' : ''}`}
              onClick={() => setDetailTab(id)}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Dense Liquid Glass Update Watch Progress Modal */}
      {showProgressModal && (
        <div className="modal-overlay" onClick={() => setShowProgressModal(false)}>
          <div className="modal-card glass-l3" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="title-lg">Update Watch Progress</h3>
              <button type="button" onClick={() => setShowProgressModal(false)}>
                <X size={18} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)' }}>
              Syncing to AniList &amp; MAL · {anime.title}
            </p>

            <div className="chip-row">
              {(['Watching', 'Completed', 'Plan to Watch'] as WatchStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`lqd-chip ${draftStatus === st ? 'selected' : ''}`}
                  onClick={() => {
                    setDraftStatus(st);
                    if (st === 'Completed') setDraftWatched(anime.totalEpisodes);
                  }}
                >
                  {st}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <button
                type="button"
                className="circle-glass-btn glass-l2"
                onClick={() => setDraftWatched((w) => Math.max(0, w - 1))}
              >
                -
              </button>
              <input
                type="range"
                min={0}
                max={anime.totalEpisodes}
                value={draftWatched}
                onChange={(e) => setDraftWatched(Number(e.target.value))}
                style={{ flex: 1, accentColor: effectiveAccent }}
              />
              <button
                type="button"
                className="circle-glass-btn glass-l2"
                onClick={() => setDraftWatched((w) => Math.min(anime.totalEpisodes, w + 1))}
              >
                +
              </button>
              <span className="mono" style={{ minWidth: 68, textAlign: 'right' }}>
                {draftWatched} / {anime.totalEpisodes}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="lqd-btn lqd-btn-outline"
                onClick={() => setShowProgressModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="lqd-btn lqd-btn-primary"
                style={
                  {
                    '--btn-accent': effectiveAccent,
                    '--btn-on-accent': atmosphere.onAccent,
                  } as React.CSSProperties
                }
                onClick={() => {
                  onUpdateProgress(anime.id, draftWatched, draftStatus);
                  setShowProgressModal(false);
                }}
              >
                Save EP {String(draftWatched).padStart(2, '0')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
