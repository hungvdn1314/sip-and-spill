import { useEffect, useState, type FormEvent } from 'react';
import {
  Beer,
  Check,
  Flame,
  MessageSquare,
  Pencil,
  RefreshCw,
  Shuffle,
  SkipForward,
  Sparkles
} from 'lucide-react';
import { MAX_CUSTOM_PROMPT_LENGTH } from '../../../../shared/constants';
import { formatTruthOrDarePrompt } from '../../../../shared/formatting';
import type { GameAction, Player, RoomSnapshot, TruthOrDareState } from '../../../../shared/types';

interface TruthOrDareViewProps {
  state: TruthOrDareState;
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onGameAction: (action: GameAction) => void;
  onNextTurn: () => void;
}

export function TruthOrDareView({
  state,
  room,
  me,
  isHost,
  onGameAction,
  onNextTurn
}: TruthOrDareViewProps) {
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customText, setCustomText] = useState('');

  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;
  const prompt = state.currentPrompt;

  useEffect(() => {
    setShowCustomForm(false);
    setCustomText('');
  }, [state.round, prompt?.id]);

  const customPreviewText =
    prompt && customText.trim()
      ? formatTruthOrDarePrompt(customText, prompt.type)
      : '';

  const handleCustomSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = customText.replace(/\s+/g, ' ').trim();
    if (!cleaned) {
      return;
    }
    onGameAction({
      gameId: 'truth_or_dare',
      type: 'set_custom_prompt',
      text: cleaned.slice(0, MAX_CUSTOM_PROMPT_LENGTH)
    });
    setCustomText('');
    setShowCustomForm(false);
  };

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Thật Hay Thách"
    >
      {/* Intensity Bar */}
      <div className="card stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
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
            <Flame size={16} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
            <span>Cấp độ bàn nhậu</span>
          </span>

          {!isHost && (
            <span
              className={`pill ${state.intensity === 'spicy' ? 'pill-danger' : 'pill-accent'}`}
            >
              {state.intensity === 'spicy' ? 'Tới Bến' : 'Khởi Động'}
            </span>
          )}
        </div>

        {isHost && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8
            }}
          >
            <button
              type="button"
              className={`btn ${state.intensity === 'chill' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: 44, minWidth: 44, width: '100%', fontSize: 14 }}
              onClick={() =>
                onGameAction({
                  gameId: 'truth_or_dare',
                  type: 'set_intensity',
                  intensity: 'chill'
                })
              }
            >
              <Sparkles size={16} aria-hidden="true" />
              <span>Khởi Động</span>
            </button>

            <button
              type="button"
              className={`btn ${state.intensity === 'spicy' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: 44, minWidth: 44, width: '100%', fontSize: 14 }}
              onClick={() =>
                onGameAction({
                  gameId: 'truth_or_dare',
                  type: 'set_intensity',
                  intensity: 'spicy'
                })
              }
            >
              <Flame size={16} aria-hidden="true" />
              <span>Tới Bến</span>
            </button>
          </div>
        )}
      </div>

      {/* Turn Banner */}
      <div
        className="card"
        style={{
          borderColor: isMyTurn ? 'var(--accent-primary)' : 'var(--border-subtle)',
          backgroundColor: isMyTurn ? 'var(--accent-subtle)' : 'var(--bg-surface)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8
        }}
      >
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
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

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="pill font-mono">Vòng {state.round}</span>
            {state.lastOutcome === 'completed' && (
              <span className="pill pill-success">Lượt trước: Hoàn thành</span>
            )}
            {state.lastOutcome === 'drank_penalty' && (
              <span className="pill pill-danger">Lượt trước: Chịu phạt</span>
            )}
          </div>
        </div>
      </div>

      {/* Step 1: Choose Mode */}
      {!prompt ? (
        <div className="card stack-md">
          <div className="stack-sm" style={{ textAlign: 'center', padding: '8px 0' }}>
            <h2 className="font-display" style={{ fontSize: 21, fontWeight: 800 }}>
              {isMyTurn
                ? 'Bạn chọn Thật hay Thách?'
                : `${turnPlayer?.nickname ?? 'Bạn chơi'} chọn kèo nào?`}
            </h2>
            <p className="text-secondary" style={{ fontSize: 14 }}>
              Không làm nổi hoặc né câu hỏi thì tự giác nâng ly +2 ngụm.
            </p>
          </div>

          {canControlTurn ? (
            <div className="stack-sm">
              <button
                type="button"
                className="btn btn-primary btn-block"
                style={{ minHeight: 48, minWidth: 44, width: '100%' }}
                onClick={() =>
                  onGameAction({
                    gameId: 'truth_or_dare',
                    type: 'choose_mode',
                    mode: 'truth'
                  })
                }
              >
                <MessageSquare size={18} aria-hidden="true" />
                <span>Nói Thật</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-block"
                style={{ minHeight: 48, minWidth: 44, width: '100%' }}
                onClick={() =>
                  onGameAction({
                    gameId: 'truth_or_dare',
                    type: 'choose_mode',
                    mode: 'dare'
                  })
                }
              >
                <Flame size={18} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
                <span>Thử Thách</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-block"
                style={{ minHeight: 48, minWidth: 44, width: '100%' }}
                onClick={() =>
                  onGameAction({
                    gameId: 'truth_or_dare',
                    type: 'choose_mode',
                    mode: 'random'
                  })
                }
              >
                <Shuffle size={18} aria-hidden="true" />
                <span>Ngẫu Nhiên</span>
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
              Đang chờ {turnPlayer?.nickname ?? 'bạn chơi'} chọn Thật hay Thách...
            </div>
          )}
        </div>
      ) : (
        /* Step 2: Prompt Display & Resolution */
        <div className="card stack-md">
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                className={`pill ${prompt.type === 'truth' ? 'pill-info' : 'pill-accent'}`}
              >
                {prompt.type === 'truth' ? 'NÓI THẬT' : 'THỬ THÁCH'}
              </span>
              {prompt.isCustom && <span className="pill pill-info">Kèo Tự Chế</span>}
            </div>
            <span
              className={`pill ${prompt.intensity === 'spicy' ? 'pill-danger' : ''}`}
            >
              {prompt.intensity === 'spicy' ? 'Tới Bến' : 'Khởi Động'}
            </span>
          </div>

          <div
            className="card-elevated"
            style={{
              padding: 18,
              borderColor:
                prompt.type === 'truth'
                  ? 'rgba(56, 189, 248, 0.35)'
                  : 'rgba(245, 158, 11, 0.4)'
            }}
          >
            <p
              className="font-display"
              style={{
                fontSize: 19,
                fontWeight: 700,
                lineHeight: 1.45,
                color: 'var(--text-primary)',
                overflowWrap: 'anywhere'
              }}
            >
              {prompt.text}
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              fontSize: 13,
              fontWeight: 700,
              color: 'var(--text-secondary)'
            }}
          >
            <Beer size={16} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
            <span>Bỏ qua hoặc từ chối: +{prompt.penaltySips} ngụm</span>
          </div>

          {canControlTurn ? (
            <div className="stack-sm">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 8
                }}
              >
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 44, minWidth: 44, width: '100%', fontSize: 13 }}
                  onClick={() =>
                    onGameAction({
                      gameId: 'truth_or_dare',
                      type: 'reroll_prompt'
                    })
                  }
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  <span>Đổi câu khác</span>
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 44, minWidth: 44, width: '100%', fontSize: 13 }}
                  onClick={() => setShowCustomForm((prev) => !prev)}
                >
                  <Pencil size={15} aria-hidden="true" />
                  <span>{showCustomForm ? 'Đóng nhập kèo' : 'Đặt kèo riêng'}</span>
                </button>
              </div>

              {showCustomForm && (
                <form onSubmit={handleCustomSubmit} className="stack-sm">
                  <input
                    type="text"
                    className="input"
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    maxLength={MAX_CUSTOM_PROMPT_LENGTH}
                    placeholder={
                      prompt.type === 'truth'
                        ? 'VD: Điều bạn giấu hội bạn lâu nhất là gì'
                        : 'VD: Gọi tên người bên trái và khen 3 câu'
                    }
                    aria-label="Kèo tự đặt"
                    style={{ minHeight: 44, minWidth: 44, width: '100%' }}
                  />
                  {customPreviewText && (
                    <div
                      className="card-elevated"
                      style={{
                        padding: '8px 10px',
                        borderColor: 'rgba(245, 158, 11, 0.35)',
                        fontSize: 13
                      }}
                    >
                      <span style={{ color: 'var(--text-muted)' }}>Xem trước: </span>
                      <strong style={{ color: 'var(--accent-primary)', overflowWrap: 'anywhere' }}>
                        {customPreviewText}
                      </strong>
                    </div>
                  )}
                  <button
                    type="submit"
                    className="btn btn-secondary btn-block"
                    disabled={customText.trim().length === 0}
                    style={{ minHeight: 44, minWidth: 44, width: '100%' }}
                  >
                    <Check size={16} aria-hidden="true" />
                    <span>Áp Dụng Kèo Riêng</span>
                  </button>
                </form>
              )}

              <button
                type="button"
                className="btn btn-primary btn-block"
                style={{ minHeight: 48, minWidth: 44, width: '100%' }}
                onClick={() =>
                  onGameAction({
                    gameId: 'truth_or_dare',
                    type: 'resolve',
                    outcome: 'completed'
                  })
                }
              >
                <Check size={18} aria-hidden="true" />
                <span>Đã Hoàn Thành</span>
              </button>

              <button
                type="button"
                className="btn btn-danger btn-block"
                style={{ minHeight: 48, minWidth: 44, width: '100%' }}
                onClick={() =>
                  onGameAction({
                    gameId: 'truth_or_dare',
                    type: 'resolve',
                    outcome: 'drank_penalty'
                  })
                }
              >
                <Beer size={18} aria-hidden="true" />
                <span>Chịu Phạt (+{prompt.penaltySips} Ngụm)</span>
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
              Đang chờ {turnPlayer?.nickname ?? 'bạn chơi'} trả kèo...
            </div>
          )}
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
    </section>
  );
}
