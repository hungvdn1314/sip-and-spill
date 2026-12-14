import { Beer, Crown, Gamepad2, Home, RotateCcw, Shield, Trophy } from 'lucide-react';
import { GAME_CATALOG } from '../../../../shared/constants';
import type { GameId, Player, RoomSnapshot } from '../../../../shared/types';

interface GameSummaryViewProps {
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onReplayGame: () => void;
  onEndToLobby: () => void;
  onSwitchGame: (gameId: GameId) => void;
}

function getPartyTitle(sips: number, index: number): string {
  if (sips === 0) {
    return 'Người giữ nhịp tỉnh táo';
  }
  if (index === 0) {
    return 'Chiến thần bàn nhậu';
  }
  if (index === 1) {
    return 'Tay nâng ly bền bỉ';
  }
  return 'Đồng đội hết mình';
}

export function GameSummaryView({
  room,
  me,
  isHost,
  onReplayGame,
  onEndToLobby,
  onSwitchGame
}: GameSummaryViewProps) {
  const gameOverReason =
    room.gameState?.gameId === 'kings_cup' ? room.gameState.gameOverReason : null;

  const headline =
    gameOverReason === 'deck_empty'
      ? 'Hết bộ bài 52 lá!'
      : 'Tổng kết ván chơi!';

  const subheadline =
    gameOverReason === 'deck_empty'
      ? 'Cả bàn đã chiến sạch 52 lá bài hôm nay.'
      : 'Bảng xếp hạng tửu lượng tạm thời của cả bàn.';

  const sortedPlayers = [...room.players].sort((a, b) => {
    if (b.sips !== a.sips) {
      return b.sips - a.sips;
    }
    return a.joinedAt - b.joinedAt;
  });

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Tổng kết ván chơi"
    >
      {/* Summary Header Card */}
      <div
        className="card stack-sm"
        style={{
          borderColor: 'var(--accent-primary)',
          backgroundColor: 'var(--accent-subtle)',
          textAlign: 'center',
          alignItems: 'center'
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Trophy size={26} aria-hidden="true" />
        </div>

        <h2 className="font-display" style={{ fontSize: 22, fontWeight: 800 }}>
          {headline}
        </h2>
        <p className="text-secondary" style={{ fontSize: 14 }}>
          {subheadline}
        </p>
      </div>

      {/* Leaderboard */}
      <div className="card stack-sm">
        <div className="row-between">
          <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>
            Bảng Xếp Hạng Ngụm
          </h3>
          <span className="pill font-mono">{sortedPlayers.length} người</span>
        </div>

        <div className="stack-sm">
          {sortedPlayers.map((player, index) => {
            const isTop = index === 0 && player.sips > 0;
            const isMe = player.id === me.id;
            const title = getPartyTitle(player.sips, index);

            return (
              <div
                key={player.id}
                className="card-elevated row-between"
                style={{
                  padding: '12px 14px',
                  borderColor: isTop
                    ? 'var(--accent-primary)'
                    : isMe
                      ? 'var(--border-strong)'
                      : 'var(--border-subtle)',
                  gap: 10
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    minWidth: 0,
                    flex: 1
                  }}
                >
                  <span
                    className="font-mono"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 13,
                      fontWeight: 700,
                      flexShrink: 0,
                      backgroundColor: isTop
                        ? 'var(--accent-primary)'
                        : 'var(--bg-canvas)',
                      color: isTop ? 'var(--accent-ink)' : 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    #{index + 1}
                  </span>

                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: 15,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {player.nickname}
                      </span>
                      {isMe && <span className="pill pill-accent">Bạn</span>}
                    </div>
                    <span
                      style={{
                        fontSize: 12,
                        color: isTop ? 'var(--accent-primary)' : 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      {isTop ? (
                        <Crown size={12} aria-hidden="true" />
                      ) : player.sips === 0 ? (
                        <Shield size={12} aria-hidden="true" />
                      ) : null}
                      <span>{title}</span>
                    </span>
                  </div>
                </div>

                <span
                  className="font-mono"
                  style={{
                    fontWeight: 700,
                    fontSize: 14,
                    color: 'var(--accent-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    flexShrink: 0
                  }}
                >
                  <Beer size={14} aria-hidden="true" />
                  <span>{player.sips} ngụm</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Host Actions vs Guest Wait */}
      {isHost ? (
        <div className="card stack-md">
          <button
            type="button"
            className="btn btn-primary btn-block"
            style={{ minHeight: 48, minWidth: 44, width: '100%' }}
            onClick={onReplayGame}
          >
            <RotateCcw size={18} aria-hidden="true" />
            <span>Chơi Lại Ván Này</span>
          </button>

          <div className="stack-sm">
            <span
              className="font-display"
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <Gamepad2 size={16} aria-hidden="true" />
              <span>Đổi Trò Khác</span>
            </span>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 8
              }}
            >
              {GAME_CATALOG.map((game) => {
                const isCurrent = room.activeGameId === game.id;
                return (
                  <button
                    key={game.id}
                    type="button"
                    className="btn btn-secondary"
                    style={{
                      minHeight: 44,
                      minWidth: 44,
                      width: '100%',
                      padding: '8px 10px',
                      fontSize: 13,
                      borderColor: isCurrent ? 'var(--accent-primary)' : 'var(--border-strong)'
                    }}
                    onClick={() => onSwitchGame(game.id)}
                  >
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {game.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            style={{ minHeight: 48, minWidth: 44, width: '100%' }}
            onClick={onEndToLobby}
          >
            <Home size={18} aria-hidden="true" />
            <span>Về Sảnh Chờ</span>
          </button>
        </div>
      ) : (
        <div
          className="card-elevated"
          style={{
            padding: '14px 16px',
            textAlign: 'center',
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--text-secondary)'
          }}
        >
          Đang chờ chủ bàn chọn chơi lại, đổi trò hoặc về sảnh chờ...
        </div>
      )}
    </section>
  );
}
