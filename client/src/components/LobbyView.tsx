import { useEffect, useState, type FormEvent } from 'react';
import {
  ChevronDown,
  Crown,
  Dices,
  Ear,
  Eye,
  Flame,
  MessageSquarePlus,
  Moon,
  Play,
  Send,
  Share2,
  Shuffle,
  Sparkles,
  Users
} from 'lucide-react';
import {
  DEEP_TALK_TOPICS,
  GAME_CATALOG,
  MAX_CUSTOM_PROMPT_LENGTH
} from '../../../shared/constants';
import type {
  DeepTalkTopic,
  GameId,
  InsideJokeTargetGame,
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
  onSubmitInsideJoke: (
    targetGame: InsideJokeTargetGame,
    text: string,
    todMode?: 'truth' | 'dare'
  ) => void;
  onSpinPicker: () => void;
  onOpenShare: () => void;
  onOpenPlayers: () => void;
}

function GameCardIcon({ gameId }: { gameId: GameId }) {
  switch (gameId) {
    case 'kings_cup':
      return <Dices size={19} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />;
    case 'truth_or_dare':
      return <Flame size={19} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />;
    case 'most_likely':
      return <Users size={19} style={{ color: 'var(--champagne)' }} aria-hidden="true" />;
    case 'never_have_i_ever':
      return <Sparkles size={19} style={{ color: 'var(--champagne)' }} aria-hidden="true" />;
    case 'undercover_spy':
      return <Eye size={19} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />;
    case 'deep_talk':
      return <Moon size={19} style={{ color: 'var(--champagne)' }} aria-hidden="true" />;
    case 'paranoia':
      return <Ear size={19} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />;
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
  onSubmitInsideJoke,
  onSpinPicker,
  onOpenShare,
  onOpenPlayers
}: LobbyViewProps) {
  const [selectedGameId, setSelectedGameId] = useState<GameId>('kings_cup');
  const [todIntensity, setTodIntensity] = useState<'chill' | 'spicy'>('chill');
  const [spyCountTouched, setSpyCountTouched] = useState(false);
  const [spyCount, setSpyCount] = useState<1 | 2 | 3>(() =>
    recommendedSpyCount(room.players.length)
  );
  const [includeMrWhite, setIncludeMrWhite] = useState(false);
  const [deepTalkTopic, setDeepTalkTopic] = useState<DeepTalkTopic>('all');
  const [jokeOpen, setJokeOpen] = useState(false);
  const [jokeGame, setJokeGame] = useState<InsideJokeTargetGame>('most_likely');
  const [jokeTodMode, setJokeTodMode] = useState<'truth' | 'dare'>('dare');
  const [jokeText, setJokeText] = useState('');
  const [jokeSentToast, setJokeSentToast] = useState(false);

  const canEnableMrWhite = room.players.length >= 4;
  const effectiveMrWhite = includeMrWhite && canEnableMrWhite;
  const maxAllowedSpies =
    room.players.length <= 2
      ? 1
      : effectiveMrWhite
        ? Math.max(1, Math.floor((room.players.length - 2) / 2))
        : Math.max(1, Math.floor((room.players.length - 1) / 2));

  useEffect(() => {
    if (!spyCountTouched) {
      setSpyCount(Math.min(recommendedSpyCount(room.players.length), maxAllowedSpies) as 1 | 2 | 3);
    } else if (spyCount > maxAllowedSpies) {
      setSpyCount(maxAllowedSpies as 1 | 2 | 3);
    }
  }, [room.players.length, spyCountTouched, spyCount, maxAllowedSpies]);

  const effectiveSpyCount = Math.min(spyCount, maxAllowedSpies) as 1 | 2 | 3;

  const jokeCounts = room.insideJokeCounts ?? {
    most_likely: 0,
    truth_or_dare: 0,
    never_have_i_ever: 0
  };
  const totalJokes =
    jokeCounts.most_likely + jokeCounts.truth_or_dare + jokeCounts.never_have_i_ever;

  const handleJokeSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = jokeText.replace(/\s+/g, ' ').trim();
    if (!cleaned) return;
    onSubmitInsideJoke(
      jokeGame,
      cleaned.slice(0, MAX_CUSTOM_PROMPT_LENGTH),
      jokeGame === 'truth_or_dare' ? jokeTodMode : undefined
    );
    setJokeText('');
    setJokeSentToast(true);
    window.setTimeout(() => setJokeSentToast(false), 2200);
  };

  const hostPlayer = room.players.find((p) => p.isHost) ?? room.players[0];
  const connectedCount = room.players.filter((p) => p.connected).length;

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

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={() => setJokeOpen((prev) => !prev)}
              data-testid="toggle-inside-joke-btn"
            >
              <MessageSquarePlus size={17} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
              <span>Hũ Câu Bí Mật ({totalJokes})</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={onSpinPicker}
              data-testid="lobby-spin-picker-btn"
            >
              <Shuffle size={17} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
              <span>Quay Chọn Ngẫu Nhiên</span>
            </button>
          </div>

          {jokeOpen && (
            <form
              onSubmit={handleJokeSubmit}
              className="card-elevated stack-sm"
              style={{ borderColor: 'var(--champagne-border)' }}
            >
              <div className="row-between" style={{ flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14 }}>Thả câu &ldquo;bóc phốt&rdquo; ẩn danh</strong>
                <span className="pill font-mono">{totalJokes}/30 câu</span>
              </div>
              <p className="text-secondary" style={{ fontSize: 12 }}>
                Câu hỏi được trộn ngẫu nhiên vào đầu ván mà không lộ tên người viết.
              </p>
              <div className="row-wrap" role="group" aria-label="Chọn game cho câu bí mật">
                {(
                  [
                    { id: 'most_likely', label: 'Ai Là Người' },
                    { id: 'truth_or_dare', label: 'Thật/Thách' },
                    { id: 'never_have_i_ever', label: 'Chưa Từng' }
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`mood-chip ${jokeGame === item.id ? 'mood-chip--active' : ''}`}
                    style={{ flex: 1, minHeight: 44, fontSize: 12 }}
                    onClick={() => setJokeGame(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {jokeGame === 'truth_or_dare' && (
                <div className="row-wrap">
                  <button
                    type="button"
                    className={`mood-chip ${jokeTodMode === 'truth' ? 'mood-chip--active' : ''}`}
                    style={{ flex: 1, minHeight: 44, fontSize: 12 }}
                    onClick={() => setJokeTodMode('truth')}
                  >
                    Nói Thật
                  </button>
                  <button
                    type="button"
                    className={`mood-chip ${jokeTodMode === 'dare' ? 'mood-chip--active' : ''}`}
                    style={{ flex: 1, minHeight: 44, fontSize: 12 }}
                    onClick={() => setJokeTodMode('dare')}
                  >
                    Thử Thách
                  </button>
                </div>
              )}
              <div className="row-wrap">
                <input
                  type="text"
                  className="input"
                  style={{ flex: 1, minWidth: 160 }}
                  maxLength={MAX_CUSTOM_PROMPT_LENGTH}
                  placeholder="Nhập câu nội bộ của nhóm..."
                  aria-label="Nội dung câu bí mật"
                  value={jokeText}
                  onChange={(e) => setJokeText(e.target.value)}
                  data-testid="inside-joke-input"
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={jokeText.trim().length === 0}
                  data-testid="submit-inside-joke-btn"
                >
                  <Send size={16} aria-hidden="true" />
                  <span>Thả Vào Hũ</span>
                </button>
              </div>
              {jokeSentToast && (
                <span style={{ fontSize: 12, color: 'var(--status-success-text)', fontWeight: 700 }}>
                  Đã giấu câu hỏi vào hũ chung!
                </span>
              )}
            </form>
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

      {/* Option A: Accordion 7-Game Catalog */}
      <section className="stack-sm" aria-label="Danh sách trò chơi">
        <div className="row-between">
          <h2 style={{ fontSize: 20 }}>
            {isHost ? 'Chọn Trò Chơi Khai Tiệc' : 'Các Trò Chơi Trong Bàn'}
          </h2>
          <span className="pill">{GAME_CATALOG.length} Trò Chơi</span>
        </div>

        <div className="stack-sm">
          {GAME_CATALOG.map((game) => {
            const open = game.id === selectedGameId;
            return (
              <article key={game.id} className={`acc-row ${open ? 'acc-row--open' : ''}`}>
                <button
                  type="button"
                  className="acc-trigger"
                  aria-expanded={open}
                  onClick={() => setSelectedGameId(game.id)}
                  data-testid={`select-game-${game.id}`}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <GameCardIcon gameId={game.id} />
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <strong className="game-card-title" style={{ fontSize: 16 }}>
                        {game.title}
                      </strong>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {game.subtitle}
                      </span>
                    </span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span className="pill">{game.badge}</span>
                    <ChevronDown
                      size={16}
                      style={{
                        color: 'var(--text-secondary)',
                        transform: open ? 'rotate(180deg)' : 'none',
                        transition: 'transform 180ms ease'
                      }}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {open && (
                  <div className="acc-body">
                    <p className="game-card-desc">{game.description}</p>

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
                      <div className="stack-sm">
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
                        <button
                          type="button"
                          role="switch"
                          aria-checked={effectiveMrWhite}
                          disabled={!canEnableMrWhite}
                          className={`switch-row ${effectiveMrWhite ? 'switch-row--active' : ''}`}
                          style={{ opacity: canEnableMrWhite ? 1 : 0.55 }}
                          onClick={() => setIncludeMrWhite((prev) => !prev)}
                          data-testid="lobby-mr-white-switch"
                        >
                          <span style={{ fontSize: 12, fontWeight: 700 }}>
                            Thêm Mr. White (từ 4 người)
                          </span>
                          <span className={`switch-track ${effectiveMrWhite ? 'switch-track--on' : ''}`}>
                            <span className="switch-thumb" />
                          </span>
                        </button>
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
                                ? { spyCount: effectiveSpyCount, includeMrWhite: effectiveMrWhite }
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
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
