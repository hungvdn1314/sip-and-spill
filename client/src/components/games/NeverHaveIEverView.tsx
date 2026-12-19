import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Beer, Check, Pencil, Shield, SkipForward, Users } from 'lucide-react';
import { MAX_CUSTOM_PROMPT_LENGTH } from '../../../../shared/constants';
import { formatNeverHaveIEverPrompt } from '../../../../shared/formatting';
import type {
  GameAction,
  NeverHaveIEverState,
  Player,
  RoomSnapshot
} from '../../../../shared/types';
import { useCardSwipe } from '../../lib/useCardSwipe';

interface NeverHaveIEverViewProps {
  state: NeverHaveIEverState;
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onGameAction: (action: GameAction) => void;
  onNextTurn: () => void;
}

export function NeverHaveIEverView({
  state,
  room,
  me,
  isHost,
  onGameAction,
  onNextTurn
}: NeverHaveIEverViewProps) {
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customText, setCustomText] = useState('');

  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;

  useEffect(() => {
    setShowCustomForm(false);
    setCustomText('');
  }, [state.round]);

  const { cardRef, swipeHandlers } = useCardSwipe<HTMLElement>({
    enabled: canControlTurn,
    tilt3d: false,
    onSwipeNext: () => onGameAction({ gameId: 'never_have_i_ever', type: 'next_prompt' })
  });

  const customPreviewText = customText.trim()
    ? formatNeverHaveIEverPrompt(customText)
    : '';

  const handleCustomSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = customText.replace(/\s+/g, ' ').trim();
    if (!cleaned) {
      return;
    }
    onGameAction({
      gameId: 'never_have_i_ever',
      type: 'set_custom_prompt',
      text: cleaned.slice(0, MAX_CUSTOM_PROMPT_LENGTH)
    });
    setCustomText('');
    setShowCustomForm(false);
  };

  const myChoice = state.responsesByPlayerId[me.id] ?? null;
  const drankPlayers = room.players.filter(
    (p) => state.responsesByPlayerId[p.id] === 'drank'
  );
  const safePlayers = room.players.filter(
    (p) => state.responsesByPlayerId[p.id] === 'safe'
  );
  const respondedCount = drankPlayers.length + safePlayers.length;

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Tôi Chưa Từng"
    >
      {/* De-nested Prompt Card */}
      <article
        key={state.currentPrompt.id}
        ref={cardRef}
        {...swipeHandlers}
        className="card stack-sm card-enter--snap swipe-card"
      >
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              fontWeight: 700,
              color: 'var(--text-secondary)'
            }}
          >
            <Users size={15} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
            <span>
              {isMyTurn ? 'Bạn dẫn câu' : `Dẫn câu: ${turnPlayer?.nickname ?? 'Bạn chơi'}`} · Vòng {state.round}
            </span>
          </span>
          <div className="row-wrap" style={{ gap: 6 }}>
            <span className={`pill ${state.currentPrompt.isCustom ? 'pill-info' : 'pill-accent'}`}>
              {state.currentPrompt.isCustom ? 'Câu Tự Chế' : 'Tôi Chưa Từng'}
            </span>
            <span className="pill font-mono">
              {respondedCount}/{room.players.length} đã chọn
            </span>
          </div>
        </div>

        <h2
          className="font-display"
          style={{
            fontSize: 22,
            fontWeight: 800,
            lineHeight: 1.4,
            color: 'var(--text-primary)',
            overflowWrap: 'anywhere',
            padding: '6px 0'
          }}
        >
          {state.currentPrompt.text}
        </h2>

        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          Chọn thật lòng nhé, bạn có thể đổi lựa chọn trước khi sang câu mới.
        </p>

        {canControlTurn && (
          <div className="stack-sm">
            <button
              type="button"
              className="btn btn-ghost"
              style={{
                minHeight: 46,
                minWidth: 44,
                alignSelf: 'flex-start',
                padding: '6px 10px',
                fontSize: 13
              }}
              onClick={() => setShowCustomForm((prev) => !prev)}
            >
              <Pencil size={15} aria-hidden="true" />
              <span>{showCustomForm ? 'Đóng nhập câu hỏi' : 'Tự đặt câu Tôi Chưa Từng'}</span>
            </button>

            {showCustomForm && (
              <form onSubmit={handleCustomSubmit} className="stack-sm">
                <input
                  type="text"
                  className="input"
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  maxLength={MAX_CUSTOM_PROMPT_LENGTH}
                  placeholder="Nhập trải nghiệm (VD: trốn kèo bằng lý do đau bụng)"
                  aria-label="Câu Tôi Chưa Từng tự chế"
                  style={{ minHeight: 44, minWidth: 44, width: '100%' }}
                />
                {customPreviewText && (
                  <div
                    className="card-elevated"
                    style={{
                      padding: '8px 10px',
                      borderColor: 'var(--accent-border)',
                      fontSize: 13
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)' }}>Xem trước: </span>
                    <strong style={{ color: 'var(--accent-text)', overflowWrap: 'anywhere' }}>
                      {customPreviewText}
                    </strong>
                  </div>
                )}
                <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Đổi câu sẽ làm mới lượt chọn của vòng này
                  </span>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={customText.trim().length === 0}
                    style={{ minHeight: 44, minWidth: 44, padding: '8px 16px' }}
                  >
                    Áp Dụng
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </article>

      {/* Two Tactile Response Buttons */}
      <div className="stack-sm">
        <button
          type="button"
          className="btn btn-block"
          style={{
            minHeight: 54,
            minWidth: 44,
            width: '100%',
            backgroundColor:
              myChoice === 'drank' ? 'var(--accent-primary)' : 'var(--bg-elevated)',
            color: myChoice === 'drank' ? 'var(--accent-ink)' : 'var(--text-primary)',
            borderColor:
              myChoice === 'drank' ? 'var(--accent-primary)' : 'var(--border-strong)'
          }}
          onClick={() =>
            onGameAction({
              gameId: 'never_have_i_ever',
              type: 'respond',
              choice: 'drank'
            })
          }
        >
          <Beer size={19} aria-hidden="true" />
          <span>Đã Từng (Uống 1 Ngụm)</span>
          {myChoice === 'drank' && <Check size={18} aria-hidden="true" />}
        </button>

        <button
          type="button"
          className="btn btn-block"
          style={{
            minHeight: 54,
            minWidth: 44,
            width: '100%',
            backgroundColor:
              myChoice === 'safe' ? 'rgba(34, 197, 94, 0.2)' : 'var(--bg-elevated)',
            color: myChoice === 'safe' ? '#86EFAC' : 'var(--text-primary)',
            borderColor:
              myChoice === 'safe' ? 'var(--status-success)' : 'var(--border-strong)'
          }}
          onClick={() =>
            onGameAction({
              gameId: 'never_have_i_ever',
              type: 'respond',
              choice: 'safe'
            })
          }
        >
          <Shield size={19} aria-hidden="true" />
          <span>Chưa Từng</span>
          {myChoice === 'safe' && <Check size={18} aria-hidden="true" />}
        </button>
      </div>

      {/* Live Tally & Player Badges */}
      <div className="card stack-md">
        <div className="stack-sm">
          <div className="row-between">
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-text)' }}>
              Đã uống ({drankPlayers.length})
            </span>
          </div>
          {drankPlayers.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {drankPlayers.map((player) => (
                <span
                  key={player.id}
                  className="pill pill-accent"
                  style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}
                >
                  {player.nickname}
                </span>
              ))}
            </div>
          ) : (
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Chưa có ai nhận đã từng.
            </span>
          )}
        </div>

        <div
          className="stack-sm"
          style={{ paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}
        >
          <div className="row-between">
            <span style={{ fontSize: 13, fontWeight: 700, color: '#86EFAC' }}>
              An toàn ({safePlayers.length})
            </span>
          </div>
          {safePlayers.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {safePlayers.map((player) => (
                <span
                  key={player.id}
                  className="pill pill-success"
                  style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}
                >
                  {player.nickname}
                </span>
              ))}
            </div>
          ) : (
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Chưa có ai chọn an toàn.
            </span>
          )}
        </div>
      </div>

      {/* Next Prompt Control */}
      <div className="stack-sm">
        {canControlTurn ? (
          <button
            type="button"
            className="btn btn-primary btn-block"
            style={{ minHeight: 48, minWidth: 44, width: '100%' }}
            onClick={() =>
              onGameAction({ gameId: 'never_have_i_ever', type: 'next_prompt' })
            }
          >
            <ArrowRight size={18} aria-hidden="true" />
            <span>Câu Tiếp Theo</span>
          </button>
        ) : (
          <div
            className="card-elevated"
            style={{
              padding: '12px 14px',
              textAlign: 'center',
              fontSize: 14,
              fontWeight: 600,
              color: 'var(--text-secondary)'
            }}
          >
            Chờ {turnPlayer?.nickname ?? 'bạn chơi'} chuyển câu tiếp theo...
          </div>
        )}

        {!isMyTurn && isHost && (
          <button
            type="button"
            className="btn btn-secondary btn-block"
            style={{ minHeight: 44, minWidth: 44, width: '100%' }}
            onClick={onNextTurn}
          >
            <SkipForward size={17} aria-hidden="true" />
            <span>Chủ bàn chuyển lượt</span>
          </button>
        )}
      </div>
    </section>
  );
}
