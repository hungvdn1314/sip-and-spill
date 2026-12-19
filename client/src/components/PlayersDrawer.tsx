import { useEffect } from 'react';
import {
  Crown,
  LogOut,
  UserCheck,
  UserMinus,
  Users,
  X
} from 'lucide-react';
import type { Player } from '../../../shared/types';
import { AvatarIcon } from './TopBar';

interface PlayersDrawerProps {
  open: boolean;
  players: Player[];
  me: Player;
  isHost: boolean;
  onClose: () => void;
  onKickPlayer: (targetPlayerId: string) => void;
  onTransferHost: (targetPlayerId: string) => void;
  onLeaveRoom: () => void;
}

export function PlayersDrawer({
  open,
  players,
  me,
  isHost,
  onClose,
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

        <div className="stack-sm">
          {players.map((player) => (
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
                      {!player.connected && (
                        <span className="pill">Tạm mất kết nối</span>
                      )}
                    </div>
                  </div>
                </div>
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
          ))}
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
