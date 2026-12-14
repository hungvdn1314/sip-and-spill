import { useEffect } from 'react';
import {
  Crown,
  Flame,
  GlassWater,
  LogOut,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserMinus,
  Users,
  X
} from 'lucide-react';
import { MOOD_OPTIONS } from '../../../shared/constants';
import type { MoodId, Player } from '../../../shared/types';
import { AvatarIcon } from './TopBar';

interface PlayersDrawerProps {
  open: boolean;
  players: Player[];
  me: Player;
  isHost: boolean;
  onClose: () => void;
  onSetMood: (mood: MoodId | null) => void;
  onAddSip: (delta: 1 | 2) => void;
  onKickPlayer: (targetPlayerId: string) => void;
  onTransferHost: (targetPlayerId: string) => void;
  onLeaveRoom: () => void;
}

function getMoodLabel(mood: MoodId | null): string | null {
  if (!mood) return null;
  return MOOD_OPTIONS.find((item) => item.id === mood)?.label ?? null;
}

export function PlayersDrawer({
  open,
  players,
  me,
  isHost,
  onClose,
  onSetMood,
  onAddSip,
  onKickPlayer,
  onTransferHost,
  onLeaveRoom
}: PlayersDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const maxSips = players.reduce((acc, p) => Math.max(acc, p.sips), 0);

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="drawer-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="players-drawer-title"
        data-testid="players-drawer"
      >
        <div className="sheet-header">
          <h2 id="players-drawer-title" className="sheet-title">
            <Users size={20} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
            <span>Thành Viên ({players.length})</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Đóng danh sách thành viên"
            data-testid="close-players-drawer-btn"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="card-elevated stack-sm">
          <div className="row-between">
            <span className="field-label">Trạng thái của bạn</span>
            <span className="player-sips">{me.sips} ngụm</span>
          </div>

          <div className="mood-grid" role="group" aria-label="Chọn trạng thái của bạn">
            {MOOD_OPTIONS.map((option) => {
              const active = me.mood === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  className={`mood-chip ${active ? 'mood-chip--active' : ''}`}
                  onClick={() => onSetMood(active ? null : option.id)}
                  data-testid={`mood-chip-${option.id}`}
                >
                  <Flame size={14} aria-hidden="true" />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={() => onAddSip(1)}
              data-testid="drawer-sip-1-btn"
            >
              <GlassWater size={16} aria-hidden="true" />
              <span>+1 Ngụm</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={() => onAddSip(2)}
              data-testid="drawer-sip-2-btn"
            >
              <GlassWater size={16} aria-hidden="true" />
              <span>+2 Ngụm</span>
            </button>
          </div>
        </div>

        <div className="stack-sm">
          {players.map((player) => {
            const isTopSip = maxSips > 0 && player.sips === maxSips;
            const moodLabel = getMoodLabel(player.mood);

            return (
              <article key={player.id} className="player-row">
                <div className="player-row-main">
                  <div className="player-row-identity">
                    <AvatarIcon avatarId={player.avatarId} size={18} />
                    <div style={{ minWidth: 0 }}>
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <span className="player-name">{player.nickname}</span>
                        {player.id === me.id && (
                          <span className="pill pill-info">Bạn</span>
                        )}
                      </div>
                      <div className="player-meta" style={{ marginTop: 4 }}>
                        {player.isHost && (
                          <span className="pill pill-accent">
                            <Crown size={12} aria-hidden="true" />
                            <span>Chủ bàn</span>
                          </span>
                        )}
                        {isTopSip && (
                          <span className="pill pill-danger">
                            <Trophy size={12} aria-hidden="true" />
                            <span>Chiến thần bàn nhậu</span>
                          </span>
                        )}
                        {!isTopSip && player.mood === 'chill' && (
                          <span className="pill pill-success">
                            <ShieldCheck size={12} aria-hidden="true" />
                            <span>Người giữ nhịp</span>
                          </span>
                        )}
                        {moodLabel && player.mood !== 'chill' && (
                          <span className="pill">{moodLabel}</span>
                        )}
                        {!player.connected && (
                          <span className="pill">Tạm mất kết nối</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="player-sips">{player.sips} ngụm</span>
                </div>

                {isHost && player.id !== me.id && (
                  <div className="player-actions-row">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ flex: 1, minHeight: 44, fontSize: 13 }}
                      onClick={() => onTransferHost(player.id)}
                      data-testid={`transfer-host-${player.id}`}
                    >
                      <UserCheck size={15} aria-hidden="true" />
                      <span>Trao Chủ Bàn</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ minHeight: 44, fontSize: 13 }}
                      onClick={() => onKickPlayer(player.id)}
                      data-testid={`kick-player-${player.id}`}
                    >
                      <UserMinus size={15} aria-hidden="true" />
                      <span>Mời Ra</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-danger btn-block"
          onClick={onLeaveRoom}
          data-testid="players-leave-room-btn"
        >
          <LogOut size={17} aria-hidden="true" />
          <span>Rời Bàn Tiệc</span>
        </button>
      </section>
    </div>
  );
}
