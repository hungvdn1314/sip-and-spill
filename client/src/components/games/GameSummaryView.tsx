import { useState } from 'react';
import { Award, Crown, Gamepad2, Home, RotateCcw, Share2, Trophy, Users } from 'lucide-react';
import { GAME_CATALOG } from '../../../../shared/constants';
import type { GameId, Player, RoomSnapshot } from '../../../../shared/types';
import {
  computePartyAwards,
  renderPartyRecapPng,
  shareOrDownloadRecap
} from '../../lib/recapCanvas';
import { AvatarIcon } from '../TopBar';

interface GameSummaryViewProps {
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onReplayGame: () => void;
  onEndToLobby: () => void;
  onSwitchGame: (gameId: GameId) => void;
}

export function GameSummaryView({
  room,
  me,
  isHost,
  onReplayGame,
  onEndToLobby,
  onSwitchGame
}: GameSummaryViewProps) {
  const [exportingRecap, setExportingRecap] = useState(false);
  const [recapStatus, setRecapStatus] = useState<string | null>(null);

  const awards = computePartyAwards(room);

  const handleShareRecap = async () => {
    if (exportingRecap) return;
    setExportingRecap(true);
    setRecapStatus(null);
    try {
      const blob = await renderPartyRecapPng(room, awards);
      const outcome = await shareOrDownloadRecap(blob, room.code);
      setRecapStatus(
        outcome === 'shared'
          ? 'Đã mở bảng chia sẻ ảnh tổng kết!'
          : 'Đã tải ảnh tổng kết 9:16 về máy!'
      );
    } catch {
      setRecapStatus('Không thể xuất ảnh trên trình duyệt này.');
    } finally {
      setExportingRecap(false);
    }
  };

  const gameOverReason =
    room.gameState?.gameId === 'kings_cup' ? room.gameState.gameOverReason : null;

  const headline =
    gameOverReason === 'deck_empty'
      ? 'Hết bộ bài 52 lá!'
      : 'Tổng kết ván chơi!';

  const subheadline =
    gameOverReason === 'deck_empty'
      ? 'Cả bàn đã chiến sạch 52 lá bài hôm nay.'
      : 'Khoảnh khắc đáng nhớ của cả hội bạn trên bàn tiệc.';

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
          borderColor: 'var(--accent-border)',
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

        <button
          type="button"
          className="btn btn-primary"
          disabled={exportingRecap}
          style={{ minHeight: 48, marginTop: 4 }}
          onClick={() => void handleShareRecap()}
          data-testid="share-recap-btn"
        >
          <Share2 size={17} aria-hidden="true" />
          <span>{exportingRecap ? 'Đang vẽ ảnh...' : 'Lưu / Chia Sẻ Ảnh Kỷ Niệm'}</span>
        </button>

        {recapStatus && (
          <span style={{ fontSize: 12, color: 'var(--champagne)', fontWeight: 600 }}>
            {recapStatus}
          </span>
        )}
      </div>

      {/* Party Wrapped Awards (Non-sip event awards) */}
      {awards.length > 0 && (
        <div className="card stack-sm" aria-label="Danh hiệu Party Wrapped">
          <div className="row-between">
            <h3
              className="font-display"
              style={{ fontSize: 16, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Award size={17} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
              <span>Danh Hiệu Party Wrapped</span>
            </h3>
            <span className="pill font-mono">{room.partyStats?.roundsPlayed ?? 0} vòng</span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 8
            }}
          >
            {awards.map((award) => (
              <div
                key={award.id}
                className="card-elevated stack-sm"
                style={{
                  padding: '12px',
                  gap: 4,
                  borderColor:
                    award.accent === 'ember'
                      ? 'var(--accent-border)'
                      : award.accent === 'champagne'
                        ? 'var(--champagne-border)'
                        : 'rgba(34, 197, 94, 0.35)'
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color:
                      award.accent === 'ember'
                        ? 'var(--accent-text)'
                        : award.accent === 'champagne'
                          ? 'var(--champagne)'
                          : 'var(--status-success-text)'
                  }}
                >
                  {award.title}
                </span>
                <strong style={{ fontSize: 16, overflowWrap: 'anywhere' }}>
                  {award.winnerName}
                </strong>
                <span className="text-secondary" style={{ fontSize: 12 }}>
                  {award.detail}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Clean Party Lineup (Zero Sip Tracking) */}
      <div className="card stack-sm">
        <div className="row-between">
          <h3
            className="font-display"
            style={{ fontSize: 16, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Users size={16} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
            <span>Đội Hình Bàn Tiệc</span>
          </h3>
          <span className="pill font-mono">{room.players.length} chiến hữu</span>
        </div>

        <div className="row-wrap" style={{ gap: 8 }}>
          {room.players.map((player) => {
            const isMe = player.id === me.id;
            return (
              <div
                key={player.id}
                className={`pill ${isMe ? 'pill-accent' : ''}`}
                style={{ padding: '6px 12px', fontSize: 13 }}
              >
                <AvatarIcon avatarId={player.avatarId} size={15} />
                <span>{player.nickname}</span>
                {player.isHost && (
                  <Crown size={12} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
                )}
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
                      borderColor: isCurrent ? 'var(--accent-border)' : 'var(--border-strong)'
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
