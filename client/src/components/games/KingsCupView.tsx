import { useState, type CSSProperties, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Beer,
  Check,
  Crown,
  Hand,
  Link2,
  Play,
  RefreshCw,
  ScrollText,
  SkipForward,
  Sparkles,
  Users,
  X
} from 'lucide-react';
import { MAX_RULE_LENGTH } from '../../../../shared/constants';
import {
  formatKingsCupForbiddenWord,
  formatKingsCupHouseRule
} from '../../../../shared/formatting';
import type {
  CardSuit,
  GameAction,
  KingsCupState,
  Player,
  RoomSnapshot
} from '../../../../shared/types';

interface KingsCupViewProps {
  state: KingsCupState;
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onGameAction: (action: GameAction) => void;
  onNextTurn: () => void;
}

function SuitIcon({ suit, size = 20 }: { suit: CardSuit; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {suit === 'S' && (
        <path
          d="M12 2C9 6 4 9.5 4 14a4.5 4.5 0 0 0 7.2 3.6L9.5 22h5l-1.7-4.4A4.5 4.5 0 0 0 20 14c0-4.5-5-8-8-12z"
          fill="currentColor"
        />
      )}
      {suit === 'H' && (
        <path
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          fill="currentColor"
        />
      )}
      {suit === 'D' && <path d="M12 2L20 12L12 22L4 12Z" fill="currentColor" />}
      {suit === 'C' && (
        <path
          d="M12 2.5a4 4 0 0 0-3.3 6.26A4.2 4.2 0 0 0 3.5 12.7 4.2 4.2 0 0 0 7.7 16.9c1.2 0 2.28-.5 3.05-1.3L9.3 21.5h5.4l-1.45-5.9c.77.8 1.85 1.3 3.05 1.3a4.2 4.2 0 0 0 4.2-4.2 4.2 4.2 0 0 0-5.2-3.94A4 4 0 0 0 12 2.5z"
          fill="currentColor"
        />
      )}
    </svg>
  );
}

const SUIT_LABEL_VI: Record<CardSuit, string> = {
  S: 'Bích',
  H: 'Cơ',
  D: 'Rô',
  C: 'Chuồn'
};

const FORBIDDEN_WORD_SUGGESTIONS = [
  'Không',
  'Tao / Mày',
  'Say',
  'Uống',
  'Bia',
  'Trời ơi'
] as const;

const HOUSE_RULE_SUGGESTIONS = [
  'Uống bằng tay không thuận',
  'Cấm chỉ tay vào mặt nhau',
  'Trước khi uống phải hô tên người bên trái',
  'Cấm nói tiếng Anh'
] as const;

export function KingsCupView({
  state,
  room,
  me,
  isHost,
  onGameAction,
  onNextTurn
}: KingsCupViewProps) {
  const [ruleInput, setRuleInput] = useState('');

  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;

  const currentCard = state.currentCard;
  const isRedSuit = currentCard?.suit === 'H' || currentCard?.suit === 'D';
  const suitColor = isRedSuit ? 'var(--suit-crimson)' : 'var(--card-ink)';

  const otherPlayers = room.players.filter(
    (p) => p.id !== (currentCard?.drawnByPlayerId ?? state.turnPlayerId)
  );

  const buddyPlayers = state.buddyPair
    ? state.buddyPair.map((id) => room.players.find((p) => p.id === id) ?? null)
    : null;

  const reflex = state.reflexRound;
  const myReflexIndex = reflex
    ? reflex.tappedOrder.findIndex((item) => item.playerId === me.id)
    : -1;
  const hasTappedReflex = myReflexIndex !== -1;
  const reflexLoser = reflex?.loserId
    ? room.players.find((p) => p.id === reflex.loserId) ?? null
    : null;

  const canDrawCard = !currentCard || !state.awaitingResolution;
  const canResolveTurn =
    Boolean(currentCard) &&
    state.awaitingResolution &&
    !state.requiresTargetPick &&
    !state.requiresRuleInput;

  const isForbiddenWordCard = currentCard?.rank === 'J';
  const trimmedRuleInput = ruleInput.trim();
  const rulePreviewText = trimmedRuleInput
    ? isForbiddenWordCard
      ? formatKingsCupForbiddenWord(ruleInput)
      : formatKingsCupHouseRule(ruleInput)
    : '';
  const ruleSuggestions = isForbiddenWordCard
    ? FORBIDDEN_WORD_SUGGESTIONS
    : HOUSE_RULE_SUGGESTIONS;

  const handleRuleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = ruleInput.replace(/\s+/g, ' ').trim();
    if (!cleaned) {
      return;
    }
    onGameAction({
      gameId: 'kings_cup',
      type: 'add_rule',
      ruleText: cleaned.slice(0, MAX_RULE_LENGTH)
    });
    setRuleInput('');
  };

  const turnBannerStyle: CSSProperties = {
    borderColor: isMyTurn ? 'var(--accent-primary)' : 'var(--border-subtle)',
    backgroundColor: isMyTurn ? 'var(--accent-subtle)' : 'var(--bg-surface)',
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  };

  const ivoryCardStyle: CSSProperties = {
    backgroundColor: 'var(--card-ivory)',
    color: 'var(--card-ink)',
    borderRadius: 'var(--radius-card)',
    border: '2px solid rgba(27, 20, 18, 0.14)',
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    width: '100%',
    boxSizing: 'border-box'
  };

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Bài Hoàng Đế"
    >
      {/* Turn & Status Banner */}
      <div className="card" style={turnBannerStyle}>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <Crown
              size={18}
              style={{
                color: isMyTurn ? 'var(--accent-primary)' : 'var(--text-secondary)',
                flexShrink: 0
              }}
              aria-hidden="true"
            />
            <span
              className="font-display"
              style={{
                fontWeight: 800,
                fontSize: 16,
                color: isMyTurn ? 'var(--accent-primary)' : 'var(--text-primary)',
                overflowWrap: 'anywhere'
              }}
            >
              {isMyTurn
                ? 'Lượt của bạn!'
                : `Lượt của ${turnPlayer?.nickname ?? 'bạn chơi'}`}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="pill font-mono" style={{ fontSize: 12 }}>
              Vòng {state.round}
            </span>
            <span className="pill font-mono" style={{ fontSize: 12 }}>
              Còn {state.deckRemaining}/52 lá
            </span>
          </div>
        </div>

        {/* King's Cup 4-Pip Gauge */}
        <div
          className="row-between"
          style={{
            paddingTop: 8,
            borderTop: '1px solid var(--border-subtle)',
            flexWrap: 'wrap',
            gap: 8
          }}
        >
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            <Beer size={15} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
            <span>Ly Vua:</span>
            <span className="font-mono" style={{ color: 'var(--text-primary)' }}>
              {state.kingsCupCount}/4
            </span>
          </span>

          <div
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            aria-label={`Ly Vua ${state.kingsCupCount} trên 4`}
          >
            {[1, 2, 3, 4].map((slot) => {
              const filled = slot <= state.kingsCupCount;
              const isFourth = slot === 4 && filled;
              return (
                <span
                  key={slot}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: `1px solid ${
                      isFourth
                        ? 'var(--status-danger)'
                        : filled
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)'
                    }`,
                    backgroundColor: isFourth
                      ? 'rgba(239, 68, 68, 0.2)'
                      : filled
                        ? 'var(--accent-subtle)'
                        : 'var(--bg-elevated)',
                    color: isFourth
                      ? 'var(--status-danger)'
                      : filled
                        ? 'var(--accent-primary)'
                        : 'var(--text-muted)'
                  }}
                >
                  <Crown size={14} aria-hidden="true" />
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Buddy Pair Banner */}
      {state.buddyPair && (
        <div
          className="card-elevated"
          style={{
            padding: '10px 12px',
            borderColor: 'rgba(56, 189, 248, 0.45)',
            backgroundColor: 'rgba(56, 189, 248, 0.1)',
            display: 'flex',
            alignItems: 'center',
            gap: 10
          }}
        >
          <Link2 size={17} style={{ color: 'var(--status-info)', flexShrink: 0 }} aria-hidden="true" />
          <div style={{ fontSize: 13, color: 'var(--text-primary)', minWidth: 0, overflowWrap: 'anywhere' }}>
            <strong style={{ color: 'var(--status-info)' }}>Đồng minh: </strong>
            <span>
              {buddyPlayers?.[0]?.nickname ?? 'Người chơi 1'} &{' '}
              {buddyPlayers?.[1]?.nickname ?? 'Người chơi 2'}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}> (+1 ngụm cùng chia)</span>
          </div>
        </div>
      )}

      {/* Playing Card Stage */}
      {currentCard ? (
        <article style={ivoryCardStyle} aria-label={`Lá bài ${currentCard.rank} ${SUIT_LABEL_VI[currentCard.suit]}`}>
          {/* Card Header Indices */}
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                color: suitColor,
                lineHeight: 1
              }}
            >
              <span
                className="font-display"
                style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em' }}
              >
                {currentCard.rank}
              </span>
              <SuitIcon suit={currentCard.suit} size={18} />
            </div>

            <span
              style={{
                padding: '4px 10px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'rgba(27, 20, 18, 0.08)',
                color: 'var(--card-ink)',
                fontSize: 12,
                fontWeight: 700,
                maxWidth: '70%',
                overflowWrap: 'anywhere',
                textAlign: 'right'
              }}
            >
              {currentCard.drawnByNickname} vừa rút
            </span>
          </div>

          {/* Center Emblem + Rule Title */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 8,
              padding: '6px 4px'
            }}
          >
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: 14,
                backgroundColor: isRedSuit
                  ? 'rgba(201, 59, 43, 0.1)'
                  : 'rgba(27, 20, 18, 0.07)',
                color: suitColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <SuitIcon suit={currentCard.suit} size={34} />
            </div>

            <h2
              className="font-display"
              style={{
                fontSize: 22,
                fontWeight: 800,
                color: 'var(--card-ink)',
                lineHeight: 1.2
              }}
            >
              {currentCard.ruleTitle}
            </h2>

            <p
              style={{
                fontSize: 15,
                lineHeight: 1.5,
                color: 'rgba(27, 20, 18, 0.86)',
                overflowWrap: 'anywhere'
              }}
            >
              {currentCard.ruleDescription}
            </p>
          </div>

          {/* Game Over / 4th King Alert inside Card */}
          {Boolean(state.fourthKingTriggered && currentCard.rank === 'K') && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-control)',
                backgroundColor: 'rgba(201, 59, 43, 0.12)',
                border: '1px solid rgba(201, 59, 43, 0.4)',
                color: '#8E1E13',
                fontSize: 13,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 8
              }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>
                Lá K thứ 4 đã lộ diện! Người rút uống +3 ngụm Ly Vua — vẫn tiếp tục rút cho tới hết 52 lá!
              </span>
            </div>
          )}

          {state.gameOverReason === 'deck_empty' && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-control)',
                backgroundColor: 'rgba(245, 158, 11, 0.18)',
                border: '1px solid rgba(217, 119, 6, 0.45)',
                color: '#78350F',
                fontSize: 13,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 8
              }}
            >
              <Sparkles size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>Lá cuối cùng của bộ 52 lá! Chốt lượt để xem tổng kết.</span>
            </div>
          )}

          {/* Bottom-Right Mirrored Corner */}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                color: suitColor,
                lineHeight: 1,
                transform: 'rotate(180deg)'
              }}
            >
              <span className="font-display" style={{ fontSize: 22, fontWeight: 800 }}>
                {currentCard.rank}
              </span>
              <SuitIcon suit={currentCard.suit} size={15} />
            </div>
          </div>
        </article>
      ) : (
        <div
          className="card-elevated"
          style={{
            minHeight: 196,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: 10,
            border: '2px dashed var(--border-strong)'
          }}
        >
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 14,
              backgroundColor: 'var(--accent-subtle)',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              color: 'var(--accent-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Crown size={26} aria-hidden="true" />
          </div>
          <h2 className="font-display" style={{ fontSize: 19, fontWeight: 800 }}>
            Sẵn Sàng Rút Bài
          </h2>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', maxWidth: 280 }}>
            Chạm để rút bài mới từ bộ 52 lá. Luật lá bài sẽ hiện ngay trên toàn bàn.
          </p>
        </div>
      )}

      {/* Action Confirmation Note (Rank 2, 8, 10, J) */}
      {state.lastResolutionNote && (
        <div
          className="card-elevated"
          style={{
            padding: '10px 12px',
            borderColor: 'rgba(34, 197, 94, 0.45)',
            backgroundColor: 'rgba(34, 197, 94, 0.12)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
            fontWeight: 600,
            color: '#86EFAC',
            overflowWrap: 'anywhere'
          }}
        >
          <Check size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
          <span>{state.lastResolutionNote}</span>
        </div>
      )}

      {/* Sub-action 1: Target Pick (2 or 8) */}
      {state.requiresTargetPick && (
        <div className="card stack-sm" style={{ borderColor: 'var(--accent-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={17} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} aria-hidden="true" />
            <h3 className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>
              {currentCard?.rank === '2'
                ? 'Chọn 1 bạn nhậu uống +2 ngụm'
                : 'Chọn 1 đồng minh cùng nâng ly'}
            </h3>
          </div>

          {canControlTurn ? (
            otherPlayers.length > 0 ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 8
                }}
              >
                {otherPlayers.map((player) => (
                  <button
                    key={player.id}
                    type="button"
                    className="btn btn-secondary"
                    style={{
                      minHeight: 44,
                      minWidth: 44,
                      width: '100%',
                      padding: '8px 10px',
                      fontSize: 14,
                      justifyContent: 'flex-start'
                    }}
                    onClick={() =>
                      onGameAction({
                        gameId: 'kings_cup',
                        type: 'pick_target',
                        targetPlayerId: player.id
                      })
                    }
                  >
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        minWidth: 0
                      }}
                    >
                      {player.nickname}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13 }}>
                Không có người chơi khác để chỉ định.
              </p>
            )
          ) : (
            <p className="text-secondary" style={{ fontSize: 14 }}>
              Đang chờ {turnPlayer?.nickname ?? 'người rút'} chọn bạn nhậu...
            </p>
          )}
        </div>
      )}

      {/* Sub-action 2: Custom Rule Input (10 or J) */}
      {state.requiresRuleInput && (
        <div className="card stack-sm" style={{ borderColor: 'var(--accent-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isForbiddenWordCard ? (
              <Ban size={17} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} aria-hidden="true" />
            ) : (
              <ScrollText size={17} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} aria-hidden="true" />
            )}
            <h3 className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>
              {isForbiddenWordCard
                ? 'Đặt từ cấm / luật xưng hô mới'
                : 'Đặt 1 luật bàn nhậu mới'}
            </h3>
          </div>

          {canControlTurn ? (
            <form onSubmit={handleRuleSubmit} className="stack-sm">
              <input
                type="text"
                className="input"
                value={ruleInput}
                onChange={(e) => setRuleInput(e.target.value)}
                maxLength={MAX_RULE_LENGTH}
                placeholder={
                  isForbiddenWordCard
                    ? 'Nhập từ bị cấm (VD: không, tao, say, trời ơi)'
                    : 'Nhập luật ngắn gọn (VD: uống bằng tay trái)'
                }
                aria-label="Nội dung luật mới"
                style={{ minHeight: 44, minWidth: 44, width: '100%' }}
              />

              {rulePreviewText && (
                <div
                  className="card-elevated"
                  style={{
                    padding: '10px 12px',
                    borderColor: 'rgba(245, 158, 11, 0.35)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4
                  }}
                >
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Xem trước luật sẽ ghim:
                  </span>
                  <strong
                    style={{
                      fontSize: 13,
                      color: 'var(--accent-primary)',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {rulePreviewText}
                  </strong>
                </div>
              )}

              <div className="stack-sm" style={{ gap: 6 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Gợi ý nhanh (chạm để điền):
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {ruleSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="btn btn-secondary"
                      style={{
                        minHeight: 44,
                        minWidth: 44,
                        padding: '8px 12px',
                        fontSize: 13
                      }}
                      onClick={() => setRuleInput(suggestion)}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-block"
                disabled={trimmedRuleInput.length === 0}
                style={{ minHeight: 48, minWidth: 44, width: '100%' }}
              >
                <Check size={18} aria-hidden="true" />
                <span>Ghim Luật Lên Bàn</span>
              </button>
            </form>
          ) : (
            <p className="text-secondary" style={{ fontSize: 14 }}>
              Đang chờ {turnPlayer?.nickname ?? 'người rút'} nhập luật mới...
            </p>
          )}
        </div>
      )}

      {/* Sub-action 3: Reflex Round (5) */}
      {reflex && (
        <div
          className="card stack-sm"
          style={{
            borderColor: reflex.active ? 'var(--accent-primary)' : 'var(--border-subtle)'
          }}
        >
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span
              className="font-display"
              style={{
                fontWeight: 700,
                fontSize: 15,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <Hand size={17} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              <span>Bàn Tay Nhanh (Phản Xạ Cả Bàn)</span>
            </span>
            <span className="pill font-mono" style={{ fontSize: 12 }}>
              {reflex.tappedOrder.length} đã chạm
            </span>
          </div>

          {reflex.stage === 'ready' && (
            canControlTurn ? (
              <button
                type="button"
                data-testid="start-reflex-btn"
                className="btn btn-primary btn-block"
                style={{ minHeight: 52, minWidth: 44, width: '100%', fontSize: 16 }}
                onClick={() => onGameAction({ gameId: 'kings_cup', type: 'start_reflex' })}
              >
                <Play size={19} aria-hidden="true" />
                <span>Bắt Đầu Phản Xạ (3-2-1)</span>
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
                Cầm sẵn máy lên! Chờ {turnPlayer?.nickname ?? 'người rút'} bấm Bắt Đầu...
              </div>
            )
          )}

          {reflex.stage === 'arming' && (
            <div
              className="card-elevated"
              data-testid="reflex-arming-banner"
              style={{
                padding: '18px 14px',
                textAlign: 'center',
                borderColor: 'var(--accent-primary)',
                backgroundColor: 'var(--accent-subtle)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6
              }}
            >
              <span
                className="font-display"
                style={{
                  fontSize: 42,
                  fontWeight: 800,
                  lineHeight: 1,
                  color: 'var(--accent-primary)'
                }}
              >
                {reflex.beat ?? 3}
              </span>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                Chuẩn bị... Sẵn sàng chạm ngay khi nút hiện!
              </span>
            </div>
          )}

          {reflex.stage === 'go' && reflex.active && !hasTappedReflex && (
            <button
              type="button"
              data-testid="tap-reflex-btn"
              className="btn btn-primary btn-block"
              style={{ minHeight: 56, minWidth: 44, width: '100%', fontSize: 17 }}
              onClick={() => onGameAction({ gameId: 'kings_cup', type: 'tap_reflex' })}
            >
              <Hand size={20} aria-hidden="true" />
              <span>CHẠM NGAY!</span>
            </button>
          )}

          {reflex.stage === 'go' && reflex.active && hasTappedReflex && (
            <div
              className="card-elevated"
              style={{
                padding: '10px 12px',
                borderColor: 'rgba(34, 197, 94, 0.45)',
                backgroundColor: 'rgba(34, 197, 94, 0.12)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 14,
                fontWeight: 600,
                color: '#86EFAC'
              }}
            >
              <Check size={16} aria-hidden="true" />
              <span>Bạn đã chạm hạng #{myReflexIndex + 1}! Đang chờ mọi người...</span>
            </div>
          )}

          {reflex.stage === 'done' && reflexLoser && (
            <div
              className="card-elevated"
              style={{
                padding: '10px 12px',
                borderColor: 'rgba(239, 68, 68, 0.45)',
                backgroundColor: 'rgba(239, 68, 68, 0.14)',
                color: '#FECACA',
                fontSize: 14,
                fontWeight: 700
              }}
            >
              Chậm nhất: {reflexLoser.nickname} (+1 ngụm)!
            </div>
          )}

          {reflex.stage === 'done' && !reflexLoser && (
            <div className="text-secondary" style={{ fontSize: 13 }}>
              Vòng phản xạ đã hoàn tất!
            </div>
          )}

          {reflex.tappedOrder.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {reflex.tappedOrder.map((entry, idx) => (
                <span
                  key={entry.playerId}
                  className="pill"
                  style={{
                    fontSize: 12,
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    borderColor:
                      entry.playerId === reflex.loserId
                        ? 'var(--status-danger)'
                        : 'var(--border-subtle)',
                    color:
                      entry.playerId === reflex.loserId
                        ? '#FCA5A5'
                        : 'var(--text-secondary)'
                  }}
                >
                  #{idx + 1} {entry.nickname}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Primary Turn Action Buttons */}
      <div className="stack-sm">
        {canDrawCard && canControlTurn && (
          <button
            type="button"
            data-testid="draw-card-btn"
            className="btn btn-primary btn-block"
            style={{ minHeight: 48, minWidth: 44, width: '100%' }}
            onClick={() => onGameAction({ gameId: 'kings_cup', type: 'draw_card' })}
          >
            <Sparkles size={18} aria-hidden="true" />
            <span>Rút Bài Mới</span>
          </button>
        )}

        {canResolveTurn && canControlTurn && state.gameOverReason === 'deck_empty' && (
          <button
            type="button"
            data-testid="reshuffle-deck-btn"
            className="btn btn-primary btn-block"
            style={{ minHeight: 48, minWidth: 44, width: '100%' }}
            onClick={() => onGameAction({ gameId: 'kings_cup', type: 'reshuffle_deck' })}
          >
            <RefreshCw size={18} aria-hidden="true" />
            <span>Xáo Lại Bộ 52 Lá (Chơi Tiếp)</span>
          </button>
        )}

        {canResolveTurn && canControlTurn && (
          <button
            type="button"
            data-testid="resolve-turn-btn"
            className={`btn ${state.gameOverReason === 'deck_empty' ? 'btn-secondary' : 'btn-primary'} btn-block`}
            style={{ minHeight: 48, minWidth: 44, width: '100%' }}
            onClick={() => onGameAction({ gameId: 'kings_cup', type: 'resolve_turn' })}
          >
            <ArrowRight size={18} aria-hidden="true" />
            <span>
              {state.gameOverReason === 'deck_empty'
                ? 'Chốt Lượt & Xem Tổng Kết'
                : 'Xong Lượt / Chuyển Tiếp'}
            </span>
          </button>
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

        {!canControlTurn && !state.requiresTargetPick && !state.requiresRuleInput && (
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
            Chờ {turnPlayer?.nickname ?? 'bạn chơi'}...
          </div>
        )}
      </div>

      {/* Pinned Custom Rules */}
      {state.customRules.length > 0 && (
        <div className="card stack-sm" aria-label="Luật bàn nhậu đang áp dụng">
          <div className="row-between">
            <span
              className="font-display"
              style={{
                fontSize: 14,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                color: 'var(--accent-primary)'
              }}
            >
              <ScrollText size={16} aria-hidden="true" />
              <span>Luật Bàn Nhậu ({state.customRules.length})</span>
            </span>
          </div>

          <div className="stack-sm">
            {state.customRules.map((rule) => {
              const canRemoveRule = isHost || rule.authorPlayerId === me.id;
              const isForbidden = rule.kind === 'forbidden_word';
              return (
                <div
                  key={rule.id}
                  className="card-elevated"
                  style={{
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8
                    }}
                  >
                    <span className={`pill ${isForbidden ? 'pill-danger' : 'pill-accent'}`}>
                      {isForbidden ? 'Cấm Từ' : 'Luật Bàn'}
                    </span>

                    {canRemoveRule && (
                      <button
                        type="button"
                        className="btn btn-ghost"
                        aria-label={`Gỡ luật ${rule.text}`}
                        style={{
                          minHeight: 44,
                          minWidth: 44,
                          padding: 8,
                          flexShrink: 0
                        }}
                        onClick={() =>
                          onGameAction({
                            gameId: 'kings_cup',
                            type: 'remove_rule',
                            ruleId: rule.id
                          })
                        }
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <span
                    style={{
                      fontSize: 14,
                      color: 'var(--text-primary)',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {rule.text}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Đặt bởi {rule.authorNickname}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
