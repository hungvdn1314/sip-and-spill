import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Moon,
  MoveHorizontal,
  RefreshCw,
  SkipForward,
  SlidersHorizontal
} from 'lucide-react';
import { DEEP_TALK_DEPTHS, DEEP_TALK_TOPICS } from '../../../../shared/constants';
import type {
  DeepTalkDepth,
  DeepTalkState,
  DeepTalkTopic,
  GameAction,
  Player,
  RoomSnapshot
} from '../../../../shared/types';
import { sfx } from '../../lib/soundHaptics';
import { useCardSwipe } from '../../lib/useCardSwipe';

interface DeepTalkViewProps {
  state: DeepTalkState;
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onGameAction: (action: GameAction) => void;
  onNextTurn: () => void;
}

const TOPIC_LABELS: Record<DeepTalkTopic, string> = Object.fromEntries(
  DEEP_TALK_TOPICS.map((item) => [item.id, item.label])
) as Record<DeepTalkTopic, string>;

const DEPTH_LABELS: Record<DeepTalkDepth, string> = Object.fromEntries(
  DEEP_TALK_DEPTHS.map((item) => [item.id, item.label])
) as Record<DeepTalkDepth, string>;

export function DeepTalkView({
  state,
  room,
  me,
  isHost,
  onGameAction,
  onNextTurn
}: DeepTalkViewProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;
  const prevPromptIdRef = useRef(state.currentPrompt.id);

  useEffect(() => {
    if (state.currentPrompt.id !== prevPromptIdRef.current) {
      sfx.cardFlip();
      prevPromptIdRef.current = state.currentPrompt.id;
    }
  }, [state.currentPrompt.id]);

  const { cardRef, swipeHandlers } = useCardSwipe<HTMLElement>({
    enabled: canControlTurn,
    tilt3d: false,
    onSwipeNext: () => onGameAction({ gameId: 'deep_talk', type: 'next_card' })
  });

  const activeTopicLabel = TOPIC_LABELS[state.topic] ?? 'Tất Cả';
  const activeDepthLabel = DEPTH_LABELS[state.depth ?? 'all'] ?? 'Mọi Tầng';

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Tâm Sự Đêm Khuya"
    >
      {/* Compact 1-line Header & Filter Toggle (puts Keepsake Card above the fold!) */}
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
          {isMyTurn ? (
            <strong style={{ color: 'var(--accent-text)' }}>Lượt bạn mở bài</strong>
          ) : (
            <>
              Mở bài: <strong style={{ color: 'var(--champagne)' }}>{turnPlayer?.nickname ?? 'Bạn chơi'}</strong>
            </>
          )}{' '}
          · <span className="font-mono">Lá #{state.round} ({state.remainingInTopic}/{state.totalInTopic})</span>
        </span>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ minHeight: 44, padding: '6px 12px', fontSize: 12 }}
          aria-expanded={filterOpen}
          onClick={() => setFilterOpen((prev) => !prev)}
          data-testid="deep-talk-filter-toggle-btn"
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          <span>
            {activeTopicLabel} · {activeDepthLabel}
          </span>
        </button>
      </div>

      {/* Collapsible Filter Drawer */}
      {filterOpen && (
        <div className="card stack-sm" style={{ padding: '14px' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
            Chủ đề câu hỏi
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {DEEP_TALK_TOPICS.map((item) => {
              const active = state.topic === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!canControlTurn}
                  className={`mood-chip ${active ? 'mood-chip--active' : ''}`}
                  style={{ minHeight: 44, minWidth: 44 }}
                  onClick={() =>
                    onGameAction({
                      gameId: 'deep_talk',
                      type: 'set_topic',
                      topic: item.id
                    })
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginTop: 4 }}>
            Độ sâu tâm sự
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {DEEP_TALK_DEPTHS.map((item) => {
              const active = (state.depth ?? 'all') === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!canControlTurn}
                  className={`mood-chip ${active ? 'mood-chip--active' : ''}`}
                  style={{ minHeight: 44, minWidth: 44 }}
                  onClick={() =>
                    onGameAction({
                      gameId: 'deep_talk',
                      type: 'set_depth',
                      depth: item.id
                    })
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* De-nested Deep Talk Keepsake Card (Style 3 snap-in + horizontal swipe) */}
      <article
        key={state.currentPrompt.id}
        ref={cardRef}
        {...swipeHandlers}
        className="deep-talk-keepsake card-enter--snap swipe-card"
        aria-label="Lá bài Tâm Sự Đêm Khuya"
        style={{ minHeight: 224, justifyContent: 'space-between' }}
      >
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="row-wrap" style={{ gap: 6 }}>
            <span className="pill pill-champagne">
              {TOPIC_LABELS[state.currentPrompt.topic]}
            </span>
            {state.currentPrompt.depth && (
              <span
                className={`pill ${state.currentPrompt.depth === 'wildcard' ? 'pill-accent' : ''}`}
              >
                {DEPTH_LABELS[state.currentPrompt.depth] ?? state.currentPrompt.depth}
              </span>
            )}
          </div>
          <span
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5
            }}
          >
            <Moon size={14} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
            <span>Deep Talk</span>
          </span>
        </div>

        <p
          className="font-display"
          data-testid="deep-talk-question"
          style={{
            fontSize: 23,
            fontWeight: 700,
            lineHeight: 1.44,
            color: 'var(--text-primary)',
            overflowWrap: 'anywhere',
            padding: '8px 0'
          }}
        >
          &ldquo;{state.currentPrompt.text}&rdquo;
        </p>

        <div
          style={{
            fontSize: 12,
            color: 'var(--text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6
          }}
        >
          {canControlTurn ? (
            <>
              <MoveHorizontal size={14} aria-hidden="true" />
              <span>Vuốt ngang hoặc chạm nút dưới để qua lá mới</span>
            </>
          ) : (
            <span>Mở lòng chia sẻ theo nhịp bàn</span>
          )}
        </div>
      </article>

      {/* Card Controls */}
      <div className="stack-sm">
        {canControlTurn ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
            <button
              type="button"
              data-testid="deep-talk-next-btn"
              className="btn btn-primary"
              style={{ minHeight: 48, minWidth: 44 }}
              onClick={() =>
                onGameAction({ gameId: 'deep_talk', type: 'next_card' })
              }
            >
              <ArrowRight size={18} aria-hidden="true" />
              <span>Lá Tiếp Theo</span>
            </button>

            <button
              type="button"
              data-testid="deep-talk-change-btn"
              className="btn btn-secondary"
              style={{ minHeight: 48, minWidth: 44 }}
              onClick={() =>
                onGameAction({ gameId: 'deep_talk', type: 'change_card' })
              }
            >
              <RefreshCw size={17} aria-hidden="true" />
              <span>Đổi Câu</span>
            </button>
          </div>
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
            Đang cùng chia sẻ. Chờ {turnPlayer?.nickname ?? 'bạn chơi'} mở lá tiếp theo...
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
