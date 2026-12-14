import { useEffect, useState } from 'react';
import {
  Crown,
  Dices,
  Eye,
  Flame,
  MessageCircle,
  Moon,
  Play,
  Share2,
  Sparkles,
  Users
} from 'lucide-react';
import { DEEP_TALK_TOPICS, GAME_CATALOG } from '../../../shared/constants';
import type {
  DeepTalkTopic,
  GameId,
  Player,
  RoomSnapshot,
  StartGameOptions
} from '../../../shared/types';
import { AvatarIcon } from './TopBar';

interface LobbyViewProps {
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onStartGame: (gameId: GameId, options?: StartGameOptions) => void;
  onOpenShare: () => void;
  onOpenPlayers: () => void;
}

function GameCardIcon({ gameId }: { gameId: GameId }) {
  switch (gameId) {
    case 'kings_cup':
      return <Dices size={20} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />;
    case 'truth_or_dare':
      return <Flame size={20} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />;
    case 'most_likely':
      return <Users size={20} style={{ color: 'var(--champagne)' }} aria-hidden="true" />;
    case 'never_have_i_ever':
      return <Sparkles size={20} style={{ color: 'var(--champagne)' }} aria-hidden="true" />;
    case 'undercover_spy':
      return <Eye size={20} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />;
    case 'deep_talk':
      return <Moon size={20} style={{ color: 'var(--champagne)' }} aria-hidden="true" />;
  }
}

function recommendedSpyCount(playerCount: number): 1 | 2 | 3 {
  if (playerCount >= 9) return 3;
  if (playerCount >= 6) return 2;
  return 1;
}

export function LobbyView({
  room,
  me,
  isHost,
  onStartGame,
  onOpenShare,
  onOpenPlayers
}: LobbyViewProps) {
  const [todIntensity, setTodIntensity] = useState<'chill' | 'spicy'>('chill');
  const [spyCountTouched, setSpyCountTouched] = useState(false);
  const [spyCount, setSpyCount] = useState<1 | 2 | 3>(() =>
    recommendedSpyCount(room.players.length)
  );
  const [deepTalkTopic, setDeepTalkTopic] = useState<DeepTalkTopic>('all');

  const maxAllowedSpies =
    room.players.length <= 2
      ? 1
      : Math.max(1, Math.floor((room.players.length - 1) / 2));

  useEffect(() => {
    if (!spyCountTouched) {
      setSpyCount(recommendedSpyCount(room.players.length));
    } else if (spyCount > maxAllowedSpies) {
      setSpyCount(maxAllowedSpies as 1 | 2 | 3);
    }
  }, [room.players.length, spyCountTouched, spyCount, maxAllowedSpies]);

  const effectiveSpyCount = Math.min(spyCount, maxAllowedSpies) as 1 | 2 | 3;

  const hostPlayer = room.players.find((p) => p.isHost) ?? room.players[0];
  const connectedCount = room.players.filter((p) => p.connected).length;
  const latestShout = [...room.feed]
    .reverse()
    .find((item) => item.type === 'shout' || item.type === 'cheers');

  return (
    <div className="lobby-grid">
      <div className="stack-md">
        <section className="card room-banner" aria-label="Thông tin bàn tiệc">
          <div className="room-banner-top">
            <div>
              <span className="field-label">Mã bàn tiệc</span>
              <div className="room-code-hero" data-testid="lobby-room-code">
                {room.code}
              </div>
            </div>
            <span className="pill pill-accent">
              <Users size={14} aria-hidden="true" />
              <span>
                {connectedCount}/{room.players.length} đang ở bàn
              </span>
            </span>
          </div>

          <div className="row-wrap">
            {room.players.slice(0, 12).map((player) => (
              <div key={player.id} className="pill" title={player.nickname}>
                <AvatarIcon avatarId={player.avatarId} size={14} />
                <span>{player.nickname}</span>
                {player.isHost && (
                  <Crown size={12} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
                )}
              </div>
            ))}
            {room.players.length > 12 && (
              <span className="pill">+{room.players.length - 12} bạn nữa</span>
            )}
          </div>

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={onOpenShare}
              data-testid="lobby-share-btn"
            >
              <Share2 size={17} aria-hidden="true" />
              <span>Mời Bạn &amp; QR</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={onOpenPlayers}
              data-testid="lobby-players-btn"
            >
              <Users size={17} aria-hidden="true" />
              <span>Xem Cả Bàn</span>
            </button>
          </div>

          {latestShout && (
            <div className="toast-banner toast-banner--info" role="status">
              <span className="row-wrap" style={{ gap: 6 }}>
                <MessageCircle size={15} aria-hidden="true" />
                <span>{latestShout.message}</span>
              </span>
            </div>
          )}
        </section>

        {!isHost && (
          <div className="card-elevated row-between" role="status" data-testid="guest-waiting-banner">
            <div className="stack-sm" style={{ gap: 2 }}>
              <strong style={{ fontSize: 15 }}>Đang chờ chủ bàn chọn trò</strong>
              <span className="text-secondary" style={{ fontSize: 13 }}>
                Chủ bàn hiện tại: {hostPlayer?.nickname ?? 'Chủ bàn'} · Bạn là {me.nickname}
              </span>
            </div>
            <span className="pill pill-accent">Sẵn sàng</span>
          </div>
        )}
      </div>

      <section className="stack-sm" aria-label="Danh sách trò chơi">
        <div className="row-between">
          <h2 style={{ fontSize: 20 }}>
            {isHost ? 'Chọn Trò Chơi Khai Tiệc' : 'Các Trò Chơi Trong Bàn'}
          </h2>
          <span className="pill">Không tính giờ</span>
        </div>

        <div className="game-grid">
          {GAME_CATALOG.map((game) => (
            <article key={game.id} className="game-card">
              <div className="stack-sm">
                <div className="game-card-header">
                  <div className="row-wrap" style={{ gap: 10 }}>
                    <GameCardIcon gameId={game.id} />
                    <div>
                      <h3 className="game-card-title">{game.title}</h3>
                      <div className="game-card-subtitle">{game.subtitle}</div>
                    </div>
                  </div>
                  <span className="pill">{game.badge}</span>
                </div>

                <p className="game-card-desc">{game.description}</p>
              </div>

              <div className="stack-sm">
                {isHost && game.id === 'truth_or_dare' && (
                  <div className="row-wrap" role="group" aria-label="Chọn cấp độ Thật Hay Thách">
                    <button
                      type="button"
                      className={`mood-chip ${todIntensity === 'chill' ? 'mood-chip--active' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() => setTodIntensity('chill')}
                      data-testid="lobby-tod-chill-btn"
                    >
                      Khởi Động
                    </button>
                    <button
                      type="button"
                      className={`mood-chip ${todIntensity === 'spicy' ? 'mood-chip--active' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() => setTodIntensity('spicy')}
                      data-testid="lobby-tod-spicy-btn"
                    >
                      Tới Bến
                    </button>
                  </div>
                )}

                {isHost && game.id === 'undercover_spy' && (
                  <div className="row-wrap" role="group" aria-label="Chọn số lượng Gián Điệp">
                    {([1, 2, 3] as const).map((count) => {
                      const allowed = count <= maxAllowedSpies;
                      return (
                        <button
                          key={count}
                          type="button"
                          disabled={!allowed}
                          className={`mood-chip ${effectiveSpyCount === count ? 'mood-chip--active' : ''}`}
                          style={{
                            flex: 1,
                            minHeight: 44,
                            minWidth: 44,
                            opacity: allowed ? 1 : 0.45
                          }}
                          onClick={() => {
                            setSpyCountTouched(true);
                            setSpyCount(count);
                          }}
                        >
                          {count} Gián Điệp
                        </button>
                      );
                    })}
                  </div>
                )}

                {isHost && game.id === 'deep_talk' && (
                  <div className="row-wrap" role="group" aria-label="Chọn chủ đề Tâm Sự">
                    {DEEP_TALK_TOPICS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`mood-chip ${deepTalkTopic === item.id ? 'mood-chip--active' : ''}`}
                        style={{ minHeight: 44, minWidth: 44 }}
                        onClick={() => setDeepTalkTopic(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}

                {isHost && (
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={() =>
                      onStartGame(
                        game.id,
                        game.id === 'truth_or_dare'
                          ? { intensity: todIntensity }
                          : game.id === 'undercover_spy'
                            ? { spyCount: effectiveSpyCount }
                            : game.id === 'deep_talk'
                              ? { topic: deepTalkTopic }
                              : undefined
                      )
                    }
                    data-testid={`start-game-${game.id}`}
                  >
                    <Play size={17} aria-hidden="true" />
                    <span>Bắt Đầu {game.title}</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
