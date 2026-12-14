import { ArrowRight, Moon, RefreshCw, SkipForward } from 'lucide-react';
import { DEEP_TALK_TOPICS } from '../../../../shared/constants';
import type {
  DeepTalkState,
  DeepTalkTopic,
  GameAction,
  Player,
  RoomSnapshot
} from '../../../../shared/types';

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

export function DeepTalkView({
  state,
  room,
  me,
  isHost,
  onGameAction,
  onNextTurn
}: DeepTalkViewProps) {
  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Tâm Sự Đêm Khuya"
    >
      {/* Header Banner */}
      <div
        className="card row-between"
        style={{
          flexWrap: 'wrap',
          gap: 8,
          borderColor: isMyTurn ? 'var(--accent-primary)' : 'var(--border-subtle)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <Moon size={18} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} aria-hidden="true" />
          <span className="font-display" style={{ fontWeight: 800, fontSize: 15 }}>
            {isMyTurn
              ? 'Lượt bạn mở lá bài'
              : `Mở bài: ${turnPlayer?.nickname ?? 'Bạn chơi'}`}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="pill font-mono">Lá #{state.round}</span>
          <span className="pill font-mono">
            Còn {state.remainingInTopic}/{state.totalInTopic}
          </span>
        </div>
      </div>

      {/* Topic Selector */}
      <div className="card stack-sm">
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
          Chủ đề câu hỏi
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {DEEP_TALK_TOPICS.map((item) => {
            const active = state.topic === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!canControlTurn}
                className={`btn ${active ? 'btn-primary' : 'btn-secondary'}`}
                style={{
                  minHeight: 44,
                  minWidth: 44,
                  padding: '8px 12px',
                  fontSize: 13
                }}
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
      </div>

      {/* Deep Talk Question Card */}
      <article
        className="card stack-md"
        style={{
          borderColor: 'rgba(245, 158, 11, 0.45)',
          padding: 20
        }}
        aria-label="Lá bài Tâm Sự Đêm Khuya"
      >
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span className="pill pill-accent">
            {TOPIC_LABELS[state.currentPrompt.topic]}
          </span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Mở lòng chia sẻ theo nhịp bàn
          </span>
        </div>

        <div
          className="card-elevated"
          style={{
            padding: '22px 16px',
            borderColor: 'rgba(245, 158, 11, 0.25)'
          }}
        >
          <p
            className="font-display"
            data-testid="deep-talk-question"
            style={{
              fontSize: 21,
              fontWeight: 700,
              lineHeight: 1.5,
              color: 'var(--text-primary)',
              overflowWrap: 'anywhere'
            }}
          >
            {state.currentPrompt.text}
          </p>
        </div>
      </article>

      {/* Card Controls */}
      <div className="stack-sm">
        {canControlTurn ? (
          <>
            <button
              type="button"
              data-testid="deep-talk-next-btn"
              className="btn btn-primary btn-block"
              style={{ minHeight: 48, minWidth: 44, width: '100%' }}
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
              className="btn btn-secondary btn-block"
              style={{ minHeight: 48, minWidth: 44, width: '100%' }}
              onClick={() =>
                onGameAction({ gameId: 'deep_talk', type: 'change_card' })
              }
            >
              <RefreshCw size={17} aria-hidden="true" />
              <span>Đổi Câu Khác</span>
            </button>
          </>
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
            Đang cùng chia sẻ — chờ {turnPlayer?.nickname ?? 'bạn chơi'} mở lá tiếp theo...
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
