import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Beer,
  Ear,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  RefreshCw,
  SkipForward
} from 'lucide-react';
import { MAX_CUSTOM_PROMPT_LENGTH } from '../../../../shared/constants';
import { formatMostLikelyPrompt } from '../../../../shared/formatting';
import type { GameAction, ParanoiaState, Player, RoomSnapshot } from '../../../../shared/types';
import { sfx } from '../../lib/soundHaptics';

interface ParanoiaViewProps {
  state: ParanoiaState;
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onGameAction: (action: GameAction) => void;
  onNextTurn: () => void;
}

export function ParanoiaView({
  state,
  room,
  me,
  isHost,
  onGameAction,
  onNextTurn
}: ParanoiaViewProps) {
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customText, setCustomText] = useState('');
  const [curtainOpen, setCurtainOpen] = useState(true);
  const prevOutcomeRef = useRef<string | null>(null);

  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const targetPlayer = state.targetPlayerId
    ? room.players.find((p) => p.id === state.targetPlayerId) ?? null
    : null;
  const isAsker = state.turnPlayerId === me.id;
  const canControlAsker = isAsker || isHost;
  const isTarget = state.targetPlayerId === me.id;
  const canResolveDilemma = isTarget || isHost;

  useEffect(() => {
    setShowCustomForm(false);
    setCurtainOpen(true);
  }, [state.round, state.stage]);

  useEffect(() => {
    if (
      state.stage === 'resolved' &&
      state.outcome === 'revealed' &&
      prevOutcomeRef.current !== `${state.round}:revealed`
    ) {
      sfx.reveal();
    }
    prevOutcomeRef.current = `${state.round}:${state.outcome ?? ''}`;
  }, [state.round, state.stage, state.outcome]);

  const candidates =
    room.players.length > 1
      ? room.players.filter((p) => p.id !== state.turnPlayerId)
      : room.players;

  const customPreview = customText.trim() ? formatMostLikelyPrompt(customText) : '';

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = customText.replace(/\s+/g, ' ').trim();
    if (!cleaned) return;
    onGameAction({
      gameId: 'paranoia',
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
      aria-label="Thì Thầm Tò Mò"
    >
      {/* Compact Header Banner */}
      <div
        className="card row-between"
        style={{
          padding: '12px 14px',
          flexWrap: 'wrap',
          gap: 8,
          borderColor:
            isAsker || isTarget ? 'var(--accent-border)' : 'var(--border-subtle)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Ear size={18} style={{ color: 'var(--accent-text)', flexShrink: 0 }} aria-hidden="true" />
          <span className="font-display" style={{ fontWeight: 800, fontSize: 16 }}>
            Thì Thầm Tò Mò
          </span>
        </div>

        <div className="row-wrap" style={{ gap: 6 }}>
          <span className="pill font-mono">Vòng {state.round}</span>
          <span className="pill pill-champagne">
            Cầm câu: {turnPlayer?.nickname ?? 'Bạn chơi'}
          </span>
        </div>
      </div>

      {/* Stage 1: Picking with Symmetric Curtain Anti-Peek */}
      {state.stage === 'picking' && (
        <div className="card stack-md">
          {isAsker ? (
            <>
              <div
                className={`secret-stage ${curtainOpen ? 'secret-stage--open' : ''}`}
                onClick={() => setCurtainOpen((prev) => !prev)}
              >
                <div className="secret-underlay">
                  <div className="row-wrap" style={{ justifyContent: 'center', gap: 6 }}>
                    <span className="pill pill-accent">Chỉ mình bạn thấy câu hỏi này</span>
                  </div>
                  <p
                    className="font-display"
                    data-testid="paranoia-secret-prompt"
                    style={{
                      fontSize: 20,
                      fontWeight: 800,
                      lineHeight: 1.4,
                      color: 'var(--champagne)',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {state.secretPromptForAsker ?? 'Đang tải câu hỏi...'}
                  </p>
                </div>

                <div className="curtain-cover" aria-hidden="true">
                  <Lock size={24} style={{ color: 'var(--champagne)' }} />
                  <strong className="font-display" style={{ fontSize: 17 }}>
                    Đã Kéo Rèm Che Màn Hình
                  </strong>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Chạm để kéo rèm lên đọc lại câu hỏi
                  </span>
                </div>
              </div>

              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1, minHeight: 44 }}
                  onClick={() => setCurtainOpen((prev) => !prev)}
                >
                  {curtainOpen ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  <span>{curtainOpen ? 'Hạ Rèm Che' : 'Mở Câu Hỏi'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1, minHeight: 44 }}
                  onClick={() => onGameAction({ gameId: 'paranoia', type: 'reroll_prompt' })}
                  data-testid="paranoia-reroll-btn"
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  <span>Đổi Câu</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1, minHeight: 44 }}
                  onClick={() => setShowCustomForm((prev) => !prev)}
                >
                  <Pencil size={16} aria-hidden="true" />
                  <span>{showCustomForm ? 'Đóng' : 'Tự Nghĩ'}</span>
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
                    placeholder="VD: dễ bị dụ kèo nhất bàn"
                    aria-label="Câu hỏi Thì Thầm tự đặt"
                    style={{ minHeight: 44, width: '100%' }}
                  />
                  {customPreview && (
                    <div className="card-elevated" style={{ padding: '8px 10px', fontSize: 13 }}>
                      <span className="text-muted">Xem trước: </span>
                      <strong style={{ color: 'var(--accent-text)' }}>{customPreview}</strong>
                    </div>
                  )}
                  <button
                    type="submit"
                    className="btn btn-primary btn-block"
                    disabled={customText.trim().length === 0}
                    style={{ minHeight: 44 }}
                  >
                    Dùng Câu Này
                  </button>
                </form>
              )}

              <div className="stack-sm">
                <span className="field-label">
                  Chỉ đích danh 1 người hợp câu hỏi này nhất:
                </span>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: 8
                  }}
                >
                  {candidates.map((player) => (
                    <button
                      key={player.id}
                      type="button"
                      className="btn btn-secondary"
                      style={{ minHeight: 48, minWidth: 44, width: '100%' }}
                      onClick={() =>
                        onGameAction({
                          gameId: 'paranoia',
                          type: 'pick_target',
                          targetPlayerId: player.id
                        })
                      }
                      data-testid={`paranoia-pick-${player.id}`}
                    >
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {player.nickname}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="stack-md" style={{ textAlign: 'center', padding: '14px 6px' }}>
              <div className="spy-envelope-card" style={{ gap: 10 }}>
                <Lock size={28} style={{ color: 'var(--champagne)', margin: '0 auto' }} aria-hidden="true" />
                <p className="font-display" style={{ fontSize: 19, fontWeight: 700 }}>
                  {turnPlayer?.nickname ?? 'Bạn chơi'} đang đọc câu hỏi bí mật...
                </p>
                <p className="text-secondary" style={{ fontSize: 13 }}>
                  Ai sắp bị réo tên mà không hề biết vì sao đây?
                </p>
              </div>

              {canControlAsker && isHost && !isAsker && (
                <button
                  type="button"
                  className="btn btn-secondary btn-block"
                  style={{ minHeight: 44 }}
                  onClick={onNextTurn}
                >
                  <SkipForward size={17} aria-hidden="true" />
                  <span>Chủ bàn bỏ qua lượt</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Stage 2: Dilemma */}
      {state.stage === 'dilemma' && (
        <div
          className="card stack-md reveal-drama"
          style={{
            borderColor: 'var(--accent-border)',
            backgroundColor: 'var(--accent-subtle)',
            textAlign: 'center'
          }}
        >
          <span className="pill pill-danger" style={{ margin: '0 auto' }}>
            Bị réo tên công khai
          </span>

          <h2 className="font-display" style={{ fontSize: 22, fontWeight: 800 }}>
            {turnPlayer?.nickname ?? 'Bạn chơi'} vừa chỉ đích danh{' '}
            <span style={{ color: 'var(--champagne)' }}>
              {targetPlayer?.nickname ?? state.targetNickname ?? 'bạn'}
            </span>
            !
          </h2>

          <div
            className="card-elevated"
            style={{
              padding: '18px 14px',
              borderStyle: 'dashed',
              borderColor: 'var(--champagne-border)'
            }}
          >
            <div className="font-display" style={{ fontSize: 22, fontWeight: 800, color: 'var(--champagne)' }}>
              Câu Hỏi Đang Bị Khóa
            </div>
            <p className="text-secondary" style={{ fontSize: 13, marginTop: 6 }}>
              {targetPlayer?.nickname ?? state.targetNickname} có dám uống 1 ngụm để lật câu hỏi ra cho cả bàn cùng nghe không?
            </p>
          </div>

          {canResolveDilemma ? (
            <div className="stack-sm">
              <button
                type="button"
                className="btn btn-primary btn-block"
                style={{ minHeight: 48 }}
                data-testid="paranoia-reveal-btn"
                onClick={() =>
                  onGameAction({
                    gameId: 'paranoia',
                    type: 'resolve_dilemma',
                    choice: 'drink_to_reveal'
                  })
                }
              >
                <Beer size={18} aria-hidden="true" />
                <span>Uống Để Lật Câu Hỏi</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-block"
                style={{ minHeight: 48 }}
                data-testid="paranoia-mystery-btn"
                onClick={() =>
                  onGameAction({
                    gameId: 'paranoia',
                    type: 'resolve_dilemma',
                    choice: 'accept_mystery'
                  })
                }
              >
                <Lock size={17} aria-hidden="true" />
                <span>Nhịn Tò Mò (Giữ Bí Mật)</span>
              </button>
            </div>
          ) : (
            <div className="card-elevated" style={{ padding: '12px 14px', fontSize: 14, fontWeight: 600 }}>
              Đang chờ {targetPlayer?.nickname ?? state.targetNickname} chọn lật hay giữ bí mật...
            </div>
          )}
        </div>
      )}

      {/* Stage 3: Resolved */}
      {state.stage === 'resolved' && (
        <div
          className="card stack-md reveal-drama"
          style={{
            borderColor:
              state.outcome === 'revealed'
                ? 'var(--accent-border)'
                : 'var(--border-subtle)',
            textAlign: 'center'
          }}
        >
          {state.outcome === 'revealed' ? (
            <>
              <span className="pill pill-accent" style={{ margin: '0 auto' }}>
                <Eye size={14} aria-hidden="true" />
                <span>{state.targetNickname} đã uống để lật câu hỏi!</span>
              </span>
              <p
                className="font-display"
                data-testid="paranoia-revealed-prompt"
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  lineHeight: 1.4,
                  color: 'var(--champagne)',
                  overflowWrap: 'anywhere',
                  padding: '8px 4px'
                }}
              >
                {state.revealedPrompt}
              </p>
            </>
          ) : (
            <>
              <span className="pill" style={{ margin: '0 auto' }}>
                <Lock size={14} aria-hidden="true" />
                <span>{state.targetNickname} chọn giữ bình tĩnh</span>
              </span>
              <p className="font-display" style={{ fontSize: 20, fontWeight: 800 }}>
                Câu hỏi mãi mãi chìm vào bí mật!
              </p>
              <p className="text-secondary" style={{ fontSize: 13 }}>
                Cả bàn không bao giờ biết câu hỏi vòng này là gì đâu.
              </p>
            </>
          )}

          {isAsker || isTarget || isHost ? (
            <button
              type="button"
              className="btn btn-primary btn-block"
              style={{ minHeight: 48 }}
              data-testid="paranoia-next-btn"
              onClick={() => onGameAction({ gameId: 'paranoia', type: 'next_turn' })}
            >
              <ArrowRight size={18} aria-hidden="true" />
              <span>Sang Lượt Tiếp Theo</span>
            </button>
          ) : (
            <div className="text-secondary" style={{ fontSize: 13 }}>
              Đang chờ chuyển sang người tiếp theo...
            </div>
          )}
        </div>
      )}
    </section>
  );
}
