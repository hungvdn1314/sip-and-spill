import { useEffect } from 'react';
import {
  Crown,
  Dices,
  Home,
  LogOut,
  RefreshCw,
  Settings,
  SkipForward,
  Users,
  X
} from 'lucide-react';
import { GAME_CATALOG } from '../../../shared/constants';
import type { GameId, RoomSnapshot } from '../../../shared/types';

interface HostControlsModalProps {
  open: boolean;
  room: RoomSnapshot;
  isHost: boolean;
  onClose: () => void;
  onNextTurn: () => void;
  onReplayGame: () => void;
  onEndToLobby: () => void;
  onSwitchGame: (gameId: GameId) => void;
  onSpinPicker: () => void;
  onOpenPlayers: () => void;
  onLeaveRoom: () => void;
}

export function HostControlsModal({
  open,
  room,
  isHost,
  onClose,
  onNextTurn,
  onReplayGame,
  onEndToLobby,
  onSwitchGame,
  onSpinPicker,
  onOpenPlayers,
  onLeaveRoom
}: HostControlsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const hostPlayer = room.players.find((p) => p.isHost);

  return (
    <div
      className="drawer-backdrop drawer-backdrop--center"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="host-modal-title"
        data-testid="host-controls-modal"
      >
        <div className="sheet-header">
          <h2 id="host-modal-title" className="sheet-title">
            <Settings size={20} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
            <span>{isHost ? 'Điều Khiển Chủ Bàn' : 'Tùy Chọn Bàn Tiệc'}</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Đóng bảng tùy chọn"
            data-testid="close-host-modal-btn"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {isHost ? (
          <div className="stack-md">
            {room.phase !== 'lobby' && (
              <div className="stack-sm">
                <span className="field-label">Thao tác ván đang chơi</span>
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => {
                    onNextTurn();
                    onClose();
                  }}
                  data-testid="host-next-turn-btn"
                >
                  <SkipForward size={17} aria-hidden="true" />
                  <span>Chuyển Lượt Tiếp</span>
                </button>

                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => {
                      onReplayGame();
                      onClose();
                    }}
                    data-testid="host-replay-btn"
                  >
                    <RefreshCw size={16} aria-hidden="true" />
                    <span>Chơi Lại</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => {
                      onEndToLobby();
                      onClose();
                    }}
                    data-testid="host-end-lobby-btn"
                  >
                    <Home size={16} aria-hidden="true" />
                    <span>Về Sảnh</span>
                  </button>
                </div>
              </div>
            )}

            <div className="stack-sm">
              <span className="field-label">Đổi nhanh trò chơi</span>
              <div className="stack-sm">
                {GAME_CATALOG.map((game) => {
                  const isCurrent = room.phase === 'playing' && room.activeGameId === game.id;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      className={`btn ${isCurrent ? 'btn-primary' : 'btn-secondary'} btn-block`}
                      style={{ justifyContent: 'space-between' }}
                      onClick={() => {
                        onSwitchGame(game.id);
                        onClose();
                      }}
                      data-testid={`host-switch-${game.id}`}
                    >
                      <span className="row-wrap" style={{ gap: 8 }}>
                        <Dices size={16} aria-hidden="true" />
                        <span>{game.title}</span>
                      </span>
                      <span
                        className="pill"
                        style={
                          isCurrent
                            ? {
                                backgroundColor: 'rgba(13, 12, 15, 0.28)',
                                borderColor: 'rgba(255, 255, 255, 0.3)',
                                color: '#FFFFFF'
                              }
                            : undefined
                        }
                      >
                        {isCurrent ? 'Đang chơi' : game.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => {
                onClose();
                onOpenPlayers();
              }}
              data-testid="host-manage-players-btn"
            >
              <Users size={17} aria-hidden="true" />
              <span>Quản Lý Thành Viên & Trao Quyền</span>
            </button>
          </div>
        ) : (
          <div className="card-elevated stack-sm">
            <div className="row-wrap" style={{ gap: 8 }}>
              <Crown size={18} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
              <strong>Chủ bàn: {hostPlayer?.nickname ?? 'Đang cập nhật'}</strong>
            </div>
            <p className="text-secondary" style={{ fontSize: 13 }}>
              Chủ bàn điều khiển việc đổi trò chơi, bỏ qua lượt hoặc kết thúc ván. Bạn có thể
              hô 1-2-3 Zô hoặc mời thêm bạn bất cứ lúc nào.
            </p>
          </div>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-block"
          onClick={() => {
            onClose();
            onSpinPicker();
          }}
          data-testid="host-spin-picker-btn"
        >
          <Dices size={17} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
          <span>Quay Chọn Ngẫu Nhiên Cả Bàn</span>
        </button>

        <button
          type="button"
          className="btn btn-danger btn-block"
          onClick={onLeaveRoom}
          data-testid="leave-room-btn"
        >
          <LogOut size={17} aria-hidden="true" />
          <span>Rời Bàn Tiệc</span>
        </button>
      </section>
    </div>
  );
}
