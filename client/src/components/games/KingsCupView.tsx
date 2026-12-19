import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Beer,
  Check,
  Crown,
  Hand,
  Link2,
  MoveHorizontal,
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
import { PlayingCardSuitIcon } from '../PlayingCardVisual';
import { sfx } from '../../lib/soundHaptics';
import { useCardSwipe } from '../../lib/useCardSwipe';

interface KingsCupViewProps {
  state: KingsCupState;
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onGameAction: (action: GameAction) => void;
  onNextTurn: () => void;
}

const SUIT_LABEL_VI: Record<CardSuit, string> = {
  S: 'Bích',
  H: 'Cơ',
  D: 'Rô',
  C: 'Chuồn'
};

const KING_PIP_SUITS: readonly CardSuit[] = ['S', 'H', 'D', 'C'];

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
  const lastCardIdRef = useRef<string | null>(state.currentCard?.id ?? null);
  const lastReflexKeyRef = useRef<string>('');
  const tappedLocallyKeyRef = useRef<string | null>(null);

  const currentCard = state.currentCard;

  useEffect(() => {
    const id = currentCard?.id ?? null;
    if (id && id !== lastCardIdRef.current) {
      sfx.cardFlip();
    }
    lastCardIdRef.current = id;
  }, [currentCard?.id]);

  useEffect(() => {
    const key = state.reflexRound
      ? `${state.reflexRound.stage}:${state.reflexRound.beat ?? ''}`
      : '';
    if (key && key !== lastReflexKeyRef.current) {
      if (state.reflexRound?.stage === 'arming') {
        sfx.tick();
      } else if (state.reflexRound?.stage === 'go') {
        sfx.go();
      }
    }
    lastReflexKeyRef.current = key;
  }, [state.reflexRound]);

  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;

  const isRedSuit = currentCard?.suit === 'H' || currentCard?.suit === 'D';
  const suitColor = isRedSuit ? 'var(--suit-crimson)' : 'var(--card-ink)';

  const otherPlayers = room.players.filter(
    (p) => p.id !== (currentCard?.drawnByPlayerId ?? state.turnPlayerId)
  );

  const buddyPlayers = state.buddyPair
    ? state.buddyPair.map((id) => room.players.find((p) => p.id === id) ?? null)
    : null;

  const reflex = state.reflexRound;
  const reflexKey = reflex
    ? `${state.round}:${state.drawnCount}:${currentCard?.id ?? '5'}`
    : '';
  const connectedCount = Math.max(1, room.players.filter((p) => p.connected).length);
  const myReflexIndex = reflex
    ? reflex.tappedOrder.findIndex((item) => item.playerId === me.id)
    : -1;
  const hasTappedReflex = myReflexIndex !== -1;
  const reflexLoser = reflex?.loserId
    ? room.players.find((p) => p.id === reflex.loserId) ?? null
    : null;

  useEffect(() => {
    if (!reflex || reflex.stage !== 'go') {
      tappedLocallyKeyRef.current = null;
    }
  }, [reflex?.stage, reflexKey]);

  const handleTapReflex = () => {
    if (!reflex || reflex.stage !== 'go' || !reflex.active || hasTappedReflex) {
      return;
    }
    if (tappedLocallyKeyRef.current === reflexKey) {
      return;
    }
    tappedLocallyKeyRef.current = reflexKey;
    onGameAction({ gameId: 'kings_cup', type: 'tap_reflex' });
  };

  const isReflexBlockingResolve = Boolean(
    reflex &&
      (reflex.stage === 'arming' ||
        (reflex.stage === 'go' && reflex.active && !hasTappedReflex))
  );
  const canDrawCard = !currentCard || !state.awaitingResolution;
  const canResolveTurn =
    Boolean(currentCard) &&
    state.awaitingResolution &&
    !state.requiresTargetPick &&
    !state.requiresRuleInput &&
    !isReflexBlockingResolve;

  const { cardRef, swipeHandlers } = useCardSwipe<HTMLElement>({
    enabled: canControlTurn && Boolean(currentCard) && (canResolveTurn || canDrawCard),
    tilt3d: true,
    onSwipeNext: () => {
      if (canResolveTurn) {
        onGameAction({ gameId: 'kings_cup', type: 'resolve_turn' });
      } else if (canDrawCard) {
        onGameAction({ gameId: 'kings_cup', type: 'draw_card' });
      }
    }
  });

  const isForbiddenWordCard = currentCard?.rank === 'J';
  const isCourtCard =
    currentCard?.rank === 'J' || currentCard?.rank === 'Q' || currentCard?.rank === 'K';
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

  // F1 Start Lights count: beat 3 -> 1 bulb, beat 2 -> 2 bulbs, beat 1 -> 3 bulbs
  const f1LitCount =
    reflex?.stage === 'arming' ? Math.min(3, Math.max(1, 4 - (reflex.beat ?? 3))) : 0;

  if (reflex && currentCard && currentCard.rank === '5') {
    const showFooter =
      (canResolveTurn && canControlTurn && reflex.stage !== 'arming' && !(reflex.stage === 'go' && !hasTappedReflex)) ||
      (!canControlTurn && reflex.stage === 'done');

    return (
      <section
        className="reflex-focus-screen"
        data-testid="reflex-focus-screen"
        aria-label={`Lá bài ${currentCard.rank} ${SUIT_LABEL_VI[currentCard.suit]}`}
      >
        <div className="reflex-focus-header">
          <div className="reflex-focus-title-group">
            <span className="reflex-card-chip" style={{ color: suitColor }}>
              <span>5</span>
              <PlayingCardSuitIcon suit={currentCard.suit} size={14} />
            </span>
            <h2 className="font-display" style={{ fontSize: 18, fontWeight: 800 }}>
              Bàn Tay Nhanh
            </h2>
          </div>

          <span className="pill font-mono">
            {reflex.tappedOrder.length}/{connectedCount} chạm
          </span>
        </div>

        {reflex.stage === 'ready' &&
          (canControlTurn ? (
            <button
              type="button"
              data-testid="start-reflex-btn"
              className="reflex-pad reflex-pad--ready"
              onClick={() => onGameAction({ gameId: 'kings_cup', type: 'start_reflex' })}
            >
              <div className="f1-housing f1-housing--lg" aria-hidden="true">
                {[1, 2, 3].map((slot) => (
                  <div key={slot} className="f1-lamp" />
                ))}
              </div>
              <span className="font-display reflex-pad-title">Bắt Đầu</span>
              <span className="reflex-pad-sub">Đèn xanh thì chạm — chậm nhất uống!</span>
              <span className="pill pill-accent">
                <Play size={14} aria-hidden="true" />
                <span>Chạm để chạy 3-2-1</span>
              </span>
            </button>
          ) : (
            <div className="reflex-pad reflex-pad--waiting">
              <div className="f1-housing f1-housing--lg" aria-hidden="true">
                {[1, 2, 3].map((slot) => (
                  <div key={slot} className="f1-lamp" />
                ))}
              </div>
              <span className="font-display reflex-pad-title">Sẵn Sàng</span>
              <span className="reflex-pad-sub">Đèn xanh thì chạm — chậm nhất uống!</span>
              <span className="pill">
                Chờ {turnPlayer?.nickname ?? 'chủ lượt'} bấm...
              </span>
            </div>
          ))}

        {reflex.stage === 'arming' && (
          <div
            className="reflex-pad reflex-pad--arming"
            data-testid="reflex-arming-banner"
            data-lit={f1LitCount}
          >
            <div className="f1-housing f1-housing--lg" aria-hidden="true">
              {[1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className={`f1-lamp ${slot <= f1LitCount ? 'f1-lamp--red' : ''}`}
                />
              ))}
            </div>
            <span className="font-mono reflex-beat-num">{reflex.beat ?? 3}</span>
            <span className="reflex-pad-sub">Chờ đèn xanh...</span>
          </div>
        )}

        {reflex.stage === 'go' && reflex.active && !hasTappedReflex && (
          <button
            type="button"
            data-testid="tap-reflex-btn"
            className="reflex-pad reflex-pad--go"
            onPointerDown={(e) => {
              if (e.button !== 0 && e.pointerType === 'mouse') return;
              handleTapReflex();
            }}
            onClick={handleTapReflex}
          >
            <div className="f1-housing f1-housing--lg f1-housing--go" aria-hidden="true">
              {[1, 2, 3].map((slot) => (
                <div key={slot} className="f1-lamp f1-lamp--green" />
              ))}
            </div>
            <Hand size={52} aria-hidden="true" />
            <span className="font-display reflex-go-title">CHẠM NGAY!</span>
            <span className="reflex-go-sub">Chạm bất kỳ đâu</span>
          </button>
        )}

        {reflex.stage === 'go' && reflex.active && hasTappedReflex && (
          <div className="reflex-pad reflex-pad--tapped">
            <div className="reflex-check-badge" aria-hidden="true">
              <Check size={34} />
            </div>
            <span className="font-display reflex-pad-title">Hạng #{myReflexIndex + 1}</span>
            <span className="reflex-pad-sub">An toàn! Chờ người cuối...</span>
            {reflex.tappedOrder.length > 0 && (
              <div className="reflex-ranks-wrap">
                {reflex.tappedOrder.map((entry, idx) => (
                  <span key={entry.playerId} className="pill">
                    #{idx + 1} {entry.nickname}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {reflex.stage === 'done' && (
          <div className="reflex-pad reflex-pad--done">
            {reflexLoser ? (
              <>
                <span className="pill pill-danger">Chậm nhất</span>
                <span className="font-display reflex-loser-name">{reflexLoser.nickname}</span>
                <span className="reflex-pad-sub">Uống 1 ngụm!</span>
              </>
            ) : (
              <span className="font-display reflex-pad-title">Xong lượt!</span>
            )}

            {reflex.tappedOrder.length > 0 && (
              <div className="reflex-ranks-wrap">
                {reflex.tappedOrder.map((entry, idx) => {
                  const isLoser = entry.playerId === reflex.loserId;
                  return (
                    <span
                      key={entry.playerId}
                      className={`pill ${isLoser ? 'pill-danger' : ''}`}
                    >
                      #{idx + 1} {entry.nickname}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {showFooter && (
          <div className="reflex-focus-footer">
            {canResolveTurn && canControlTurn && reflex.stage === 'ready' && (
              <button
                type="button"
                data-testid="resolve-turn-btn"
                className="btn btn-ghost btn-block"
                style={{ minHeight: 44, fontSize: 13 }}
                onClick={() => onGameAction({ gameId: 'kings_cup', type: 'resolve_turn' })}
              >
                <SkipForward size={15} aria-hidden="true" />
                <span>Qua lượt</span>
              </button>
            )}

            {canResolveTurn && canControlTurn && reflex.stage !== 'ready' && (
              <>
                {state.gameOverReason === 'deck_empty' && (
                  <button
                    type="button"
                    data-testid="reshuffle-deck-btn"
                    className="btn btn-primary btn-block"
                    style={{ minHeight: 48 }}
                    onClick={() => onGameAction({ gameId: 'kings_cup', type: 'reshuffle_deck' })}
                  >
                    <RefreshCw size={18} aria-hidden="true" />
                    <span>Xáo Lại Bộ 52 Lá</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="resolve-turn-btn"
                  className={`btn ${state.gameOverReason === 'deck_empty' ? 'btn-secondary' : 'btn-primary'} btn-block`}
                  style={{ minHeight: 48 }}
                  onClick={() => onGameAction({ gameId: 'kings_cup', type: 'resolve_turn' })}
                >
                  <ArrowRight size={18} aria-hidden="true" />
                  <span>
                    {state.gameOverReason === 'deck_empty'
                      ? 'Xem Tổng Kết'
                      : reflex.stage === 'go'
                        ? 'Chốt Lượt Sớm'
                        : 'Qua Lượt Tiếp Theo'}
                  </span>
                </button>
              </>
            )}

            {!canControlTurn && reflex.stage === 'done' && (
              <p className="text-secondary" style={{ textAlign: 'center', fontSize: 13 }}>
                Chờ {turnPlayer?.nickname ?? 'chủ lượt'} qua lượt...
              </p>
            )}
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Bài Hoàng Đế"
    >
      {/* Compact Turn & Ly Vua Status Header */}
      <div className="stack-sm" style={{ padding: '2px 2px 0' }}>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <Crown
              size={18}
              style={{
                color: isMyTurn ? 'var(--accent-text)' : 'var(--champagne)',
                flexShrink: 0
              }}
              aria-hidden="true"
            />
            <span
              className="font-display"
              style={{
                fontWeight: 800,
                fontSize: 17,
                color: isMyTurn ? 'var(--accent-text)' : 'var(--text-primary)',
                overflowWrap: 'anywhere'
              }}
            >
              {isMyTurn
                ? 'Lượt của bạn!'
                : `Lượt của ${turnPlayer?.nickname ?? 'bạn chơi'}`}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="pill font-mono">Vòng {state.round}</span>
            <span className="pill pill-champagne font-mono">
              Còn {state.deckRemaining}/52 lá
            </span>
          </div>
        </div>

        {/* Ly Vua 4-King Suit Gauge */}
        <div
          className="row-between"
          style={{
            flexWrap: 'wrap',
            gap: 8
          }}
        >
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5
            }}
          >
            <Beer size={14} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
            <span>Ly Vua {state.kingsCupCount}/4</span>
          </span>

          <div
            style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
            aria-label={`Ly Vua ${state.kingsCupCount} trên 4`}
          >
            {KING_PIP_SUITS.map((suit, idx) => {
              const slot = idx + 1;
              const filled = slot <= state.kingsCupCount;
              const isFourth = slot === 4 && filled;
              return (
                <span
                  key={suit}
                  className={`king-pip ${
                    isFourth ? 'king-pip--fourth' : filled ? 'king-pip--active' : ''
                  }`}
                >
                  <span>K</span>
                  <PlayingCardSuitIcon suit={suit} size={13} />
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Single Merged Wrapped Rules & Buddy Strip (no duplicate banner) */}
      {(state.customRules.length > 0 || buddyPlayers) && (
        <div
          className="row-wrap"
          aria-label="Nhắc nhanh luật bàn nhậu"
          data-testid="active-rules-strip"
        >
          {buddyPlayers && (
            <span className="pill pill-info">
              <Link2 size={13} aria-hidden="true" />
              <span>
                Đồng minh: {buddyPlayers[0]?.nickname ?? 'A'} &amp; {buddyPlayers[1]?.nickname ?? 'B'}
              </span>
            </span>
          )}
          {state.customRules.map((rule) => (
            <span
              key={rule.id}
              className={`pill ${rule.kind === 'forbidden_word' ? 'pill-danger' : 'pill-accent'}`}
              style={{ whiteSpace: 'normal' }}
            >
              <Ban size={12} aria-hidden="true" />
              <span>{rule.text}</span>
            </span>
          ))}
        </div>
      )}

      <div className="kings-stage-grid">
        {/* Column 1: Card Face / Card Back + Turn Actions */}
        <div className="stack-md" style={{ minWidth: 0 }}>
          {currentCard ? (
            <div className={`card-stack-wrap ${state.deckRemaining > 1 ? 'card-stack-wrap--deck' : ''}`}>
              <article
                key={currentCard.id}
                ref={cardRef}
                {...swipeHandlers}
                className="playing-card-face playing-card-flip-in swipe-card"
                aria-label={`Lá bài ${currentCard.rank} ${SUIT_LABEL_VI[currentCard.suit]}`}
              >
                <div className="foil-sheen foil-sheen--sweep" aria-hidden="true" />

                {/* Subtle Center Watermark Suit */}
                <div className="playing-card-watermark" style={{ color: suitColor }}>
                  <PlayingCardSuitIcon suit={currentCard.suit} size={138} />
                </div>

                {/* Top-Left Corner Suit Index & Drawer Pill */}
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div className="playing-card-index" style={{ color: suitColor }}>
                    <span className="playing-card-rank">{currentCard.rank}</span>
                    <PlayingCardSuitIcon suit={currentCard.suit} size={19} />
                  </div>

                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      padding: '5px 11px',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'rgba(24, 21, 19, 0.08)',
                      border: '1px solid rgba(24, 21, 19, 0.14)',
                      color: 'var(--card-ink)',
                      fontSize: 12,
                      fontWeight: 700,
                      maxWidth: '72%',
                      overflowWrap: 'anywhere',
                      textAlign: 'right'
                    }}
                  >
                    {currentCard.drawnByNickname} vừa rút
                  </span>
                </div>

                {/* Clean Center Suit Glyph + Editorial Rule Title */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    gap: 8,
                    padding: '6px'
                  }}
                >
                  <div
                    style={{
                      color: suitColor,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6
                    }}
                  >
                    {isCourtCard && <Crown size={22} aria-hidden="true" />}
                    <PlayingCardSuitIcon suit={currentCard.suit} size={isCourtCard ? 30 : 40} />
                  </div>

                  <h2
                    className="font-display"
                    style={{
                      fontSize: 25,
                      fontWeight: 800,
                      color: 'var(--card-ink)',
                      lineHeight: 1.18
                    }}
                  >
                    {currentCard.ruleTitle}
                  </h2>

                  <p
                    style={{
                      fontSize: 15,
                      lineHeight: 1.55,
                      color: 'rgba(24, 21, 19, 0.88)',
                      maxWidth: '42ch',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {currentCard.ruleDescription}
                  </p>
                </div>

                {/* 4th King Alert inside Card */}
                {Boolean(state.fourthKingTriggered && currentCard.rank === 'K') && (
                  <div
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-input)',
                      backgroundColor: 'rgba(198, 40, 40, 0.12)',
                      border: '1px solid rgba(198, 40, 40, 0.42)',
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
                      Lá K thứ 4 đã lộ diện! Ly Vua bùng nổ và cả bàn vẫn tiếp tục rút cho tới hết 52 lá!
                    </span>
                  </div>
                )}

                {state.gameOverReason === 'deck_empty' && (
                  <div
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-input)',
                      backgroundColor: 'rgba(224, 69, 34, 0.14)',
                      border: '1px solid rgba(224, 69, 34, 0.42)',
                      color: '#7C220F',
                      fontSize: 13,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8
                    }}
                  >
                    <Sparkles size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
                    <span>Lá cuối cùng của bộ 52 lá! Chốt lượt để xem tổng kết hoặc xáo bài chơi tiếp.</span>
                  </div>
                )}

                {/* Bottom Row: Swipe Cue + Mirrored Corner Index */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    position: 'relative',
                    zIndex: 1
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'rgba(24, 21, 19, 0.52)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    {canControlTurn && (canResolveTurn || canDrawCard) ? (
                      <>
                        <MoveHorizontal size={13} aria-hidden="true" />
                        <span>Vuốt ngang để qua lượt</span>
                      </>
                    ) : null}
                  </span>

                  <div
                    className="playing-card-index"
                    style={{
                      color: suitColor,
                      transform: 'rotate(180deg)'
                    }}
                  >
                    <span className="playing-card-rank" style={{ fontSize: 24 }}>
                      {currentCard.rank}
                    </span>
                    <PlayingCardSuitIcon suit={currentCard.suit} size={16} />
                  </div>
                </div>
              </article>
            </div>
          ) : (
            /* Ornate Midnight Velvet Card Back when waiting to draw */
            <div className="playing-card-back">
              <div className="playing-card-back-corners">
                <PlayingCardSuitIcon suit="S" size={18} />
                <PlayingCardSuitIcon suit="H" size={18} />
              </div>

              <div className="stack-sm" style={{ alignItems: 'center' }}>
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 16,
                    backgroundColor: 'var(--accent-subtle)',
                    border: '1px solid var(--accent-border)',
                    color: 'var(--champagne)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Crown size={28} aria-hidden="true" />
                </div>
                <h2 className="font-display" style={{ fontSize: 22, fontWeight: 800 }}>
                  Sẵn Sàng Rút Bài
                </h2>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', maxWidth: 280 }}>
                  Chạm nút bên dưới để lật lá bài từ bộ 52 lá. Luật lá bài hiện đồng bộ trên mọi điện thoại.
                </p>
              </div>

              <div className="playing-card-back-corners">
                <PlayingCardSuitIcon suit="C" size={18} />
                <PlayingCardSuitIcon suit="D" size={18} />
              </div>
            </div>
          )}

          {/* Action Confirmation Note */}
          {state.lastResolutionNote && (
            <div
              className="card-elevated"
              style={{
                padding: '10px 14px',
                borderColor: 'rgba(34, 197, 94, 0.45)',
                backgroundColor: 'rgba(34, 197, 94, 0.12)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--status-success-text)',
                overflowWrap: 'anywhere'
              }}
            >
              <Check size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>{state.lastResolutionNote}</span>
            </div>
          )}

          {/* Sub-action 1: Target Pick (2 or 8) */}
          {state.requiresTargetPick && (
            <div className="card stack-sm" style={{ borderColor: 'var(--accent-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={17} style={{ color: 'var(--accent-text)', flexShrink: 0 }} aria-hidden="true" />
                <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>
                  {currentCard?.rank === '2'
                    ? 'Chọn 1 bạn nhậu nhận kèo uống'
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
                          padding: '8px 12px',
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
            <div className="card stack-sm" style={{ borderColor: 'var(--accent-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {isForbiddenWordCard ? (
                  <Ban size={17} style={{ color: 'var(--accent-text)', flexShrink: 0 }} aria-hidden="true" />
                ) : (
                  <ScrollText size={17} style={{ color: 'var(--accent-text)', flexShrink: 0 }} aria-hidden="true" />
                )}
                <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>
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
                        borderColor: 'var(--accent-border)',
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
                          color: 'var(--accent-text)',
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
                            padding: '8px 14px',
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
        </div>

        {/* Column 2: House Rules Board */}
        <aside className="card stack-sm" aria-label="Luật bàn nhậu đang áp dụng">
          <div className="row-between">
            <span
              className="font-display"
              style={{
                fontSize: 16,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                color: 'var(--champagne)'
              }}
            >
              <ScrollText size={16} aria-hidden="true" />
              <span>Luật Bàn Nhậu ({state.customRules.length})</span>
            </span>
            <span className="pill">52 Lá</span>
          </div>

          {state.customRules.length > 0 ? (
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
          ) : (
            <div className="card-elevated stack-sm" style={{ padding: '14px' }}>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Chưa có luật ghim trên bàn. Rút trúng lá <strong style={{ color: 'var(--text-primary)' }}>10</strong> hoặc <strong style={{ color: 'var(--text-primary)' }}>J</strong> để thêm luật bàn nhậu và từ cấm.
              </p>
              <div className="row-wrap" style={{ gap: 6 }}>
                <span className="pill">A Thác đổ</span>
                <span className="pill">5 Bàn tay nhanh</span>
                <span className="pill">9 Nối chữ</span>
                <span className="pill pill-champagne">4 K nổ Ly Vua</span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
