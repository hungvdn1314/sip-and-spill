import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Check, Crown, Eye, Pencil, SkipForward, Users } from 'lucide-react';
import { MAX_CUSTOM_PROMPT_LENGTH } from '../../../../shared/constants';
import { formatMostLikelyPrompt } from '../../../../shared/formatting';
import type { GameAction, MostLikelyState, Player, RoomSnapshot } from '../../../../shared/types';
import { sfx } from '../../lib/soundHaptics';

interface MostLikelyViewProps {
  state: MostLikelyState;
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onGameAction: (action: GameAction) => void;
  onNextTurn: () => void;
}

export function MostLikelyView({
  state,
  room,
  me,
  isHost,
  onGameAction,
  onNextTurn
}: MostLikelyViewProps) {
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customText, setCustomText] = useState('');
  const [barsReady, setBarsReady] = useState(false);
  const [localChoice, setLocalChoice] = useState<{
    promptKey: string;
    targetId: string;
  } | null>(null);
  const prevRevealedRef = useRef(state.revealed);

  const promptKey = `${state.round}:${state.currentPrompt.id}`;
  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;

  const hasVoted = state.votedPlayerIds.includes(me.id);
  const mySelectedTargetId =
    localChoice?.promptKey === promptKey && hasVoted ? localChoice.targetId : null;
  const customPreviewText = customText.trim() ? formatMostLikelyPrompt(customText) : '';

  useEffect(() => {
    if (state.revealed && !prevRevealedRef.current) {
      sfx.reveal();
    }
    prevRevealedRef.current = state.revealed;
    if (state.revealed) {
      setShowCustomForm(false);
      setBarsReady(false);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setBarsReady(true));
      });
      return () => window.cancelAnimationFrame(raf);
    }
    setBarsReady(false);
  }, [state.revealed, promptKey]);

  const handleCastVote = (targetPlayerId: string) => {
    if (state.revealed) {
      return;
    }
    setLocalChoice({ promptKey, targetId: targetPlayerId });
    onGameAction({
      gameId: 'most_likely',
      type: 'cast_vote',
      targetPlayerId
    });
  };

  const handleCustomSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = customText.replace(/\s+/g, ' ').trim();
    if (!cleaned) {
      return;
    }
    onGameAction({
      gameId: 'most_likely',
      type: 'set_custom_prompt',
      text: cleaned.slice(0, MAX_CUSTOM_PROMPT_LENGTH)
    });
    setCustomText('');
    setShowCustomForm(false);
  };

  const tallyByTarget = new Map<string, Player[]>();
  let totalVotesCount = 0;
  if (state.revealed && state.revealedVotes) {
    for (const [voterId, targetId] of Object.entries(state.revealedVotes)) {
      const voter = room.players.find((p) => p.id === voterId);
      if (!voter) continue;
      const list = tallyByTarget.get(targetId) ?? [];
      list.push(voter);
      tallyByTarget.set(targetId, list);
      totalVotesCount += 1;
    }
  }

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Ai Là Người"
    >
      {/* De-nested Prompt Card with Inline Turn Meta */}
      <div className="card stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
            <Users size={15} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
            <span>
              {isMyTurn ? 'Bạn cầm trịch' : `Cầm trịch: ${turnPlayer?.nickname ?? 'Bạn chơi'}`} · Vòng {state.round}
            </span>
          </span>
          <div className="row-wrap" style={{ gap: 6 }}>
            <span className={`pill ${state.currentPrompt.isCustom ? 'pill-info' : 'pill-accent'}`}>
              {state.currentPrompt.isCustom ? 'Câu Tự Chế' : 'Bình Chọn'}
            </span>
            <span className="pill font-mono">
              Đã vote: {state.votedPlayerIds.length}/{room.players.length}
            </span>
          </div>
        </div>

        <h2
          className="font-display"
          style={{
            fontSize: 22,
            fontWeight: 800,
            lineHeight: 1.38,
            color: 'var(--text-primary)',
            overflowWrap: 'anywhere',
            padding: '6px 0'
          }}
        >
          {state.currentPrompt.text}
        </h2>

        {!state.revealed && canControlTurn && (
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
              <span>{showCustomForm ? 'Đóng nhập câu hỏi' : 'Đặt câu hỏi riêng'}</span>
            </button>

            {showCustomForm && (
              <form onSubmit={handleCustomSubmit} className="stack-sm">
                <input
                  type="text"
                  className="input"
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  maxLength={MAX_CUSTOM_PROMPT_LENGTH}
                  placeholder="Nhập nội dung (VD: hay trễ hẹn nhất hội)"
                  aria-label="Câu hỏi tự chế"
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
                    Đổi câu hỏi sẽ reset phiếu đang chọn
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
      </div>

      {/* Voting Grid or Style B Winner Spotlight Results */}
      {!state.revealed ? (
        <div className="card stack-sm">
          <h3 className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>
            Chọn 1 thành viên trên bàn
          </h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8
            }}
          >
            {room.players.map((player) => {
              const isSelected = mySelectedTargetId === player.id;
              const playerHasVoted = state.votedPlayerIds.includes(player.id);

              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => handleCastVote(player.id)}
                  className="btn"
                  style={{
                    minHeight: 52,
                    minWidth: 44,
                    width: '100%',
                    padding: '10px 12px',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    justifyContent: 'center',
                    gap: 4,
                    textAlign: 'left',
                    backgroundColor: isSelected
                      ? 'var(--accent-subtle)'
                      : 'var(--bg-elevated)',
                    borderColor: isSelected
                      ? 'var(--accent-border)'
                      : 'var(--border-subtle)',
                    color: 'var(--text-primary)'
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: 14,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        minWidth: 0
                      }}
                    >
                      {player.nickname}
                    </span>

                    {isSelected && (
                      <Check
                        size={15}
                        style={{ color: 'var(--accent-text)', flexShrink: 0 }}
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: isSelected
                        ? 'var(--accent-text)'
                        : playerHasVoted
                          ? 'var(--status-success-text)'
                          : 'var(--text-muted)'
                    }}
                  >
                    {isSelected
                      ? 'Bạn đã chọn'
                      : playerHasVoted
                        ? 'Đã bỏ phiếu'
                        : 'Chạm để chọn'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="card stack-sm reveal-drama">
          <div className="row-between">
            <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>
              Kết quả bình chọn
            </h3>
            <span className="pill pill-champagne font-mono">{totalVotesCount} phiếu</span>
          </div>

          {state.winnerIds.length === 0 ? (
            <p className="text-secondary" style={{ fontSize: 13 }}>
              Chưa có phiếu nào được bầu ở lượt này.
            </p>
          ) : (
            <div className="stack-sm">
              {room.players
                .filter((p) => (tallyByTarget.get(p.id)?.length ?? 0) > 0)
                .sort(
                  (a, b) =>
                    (tallyByTarget.get(b.id)?.length ?? 0) -
                    (tallyByTarget.get(a.id)?.length ?? 0)
                )
                .map((target) => {
                  const voters = tallyByTarget.get(target.id) ?? [];
                  const isWin = state.winnerIds.includes(target.id);
                  const pct =
                    totalVotesCount > 0 ? Math.round((voters.length / totalVotesCount) * 100) : 0;
                  return (
                    <div
                      key={target.id}
                      className={`vote-row ${isWin ? 'vote-row--winner' : 'vote-row--dim'}`}
                    >
                      <div className="row-between" style={{ gap: 8 }}>
                        <strong
                          style={{
                            fontSize: 14,
                            color: isWin ? 'var(--champagne)' : 'var(--text-primary)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6
                          }}
                        >
                          {isWin && (
                            <Crown size={14} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
                          )}
                          <span>{target.nickname}</span>
                        </strong>
                        <span
                          className="font-mono"
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: isWin ? 'var(--champagne)' : 'var(--text-secondary)'
                          }}
                        >
                          {voters.length} phiếu ({pct}%)
                        </span>
                      </div>

                      <div className="vote-track">
                        <div
                          className="vote-fill"
                          style={{ width: barsReady ? `${pct}%` : '0%' }}
                        />
                      </div>

                      <span
                        style={{
                          fontSize: 12,
                          color: 'var(--text-secondary)',
                          overflowWrap: 'anywhere'
                        }}
                      >
                        Người bầu: {voters.map((v) => v.nickname).join(', ')}
                      </span>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* Reveal / Next Controls */}
      <div className="stack-sm">
        {!state.revealed && canControlTurn && (
          <button
            type="button"
            className="btn btn-primary btn-block"
            style={{ minHeight: 48, minWidth: 44, width: '100%' }}
            onClick={() => onGameAction({ gameId: 'most_likely', type: 'reveal_votes' })}
          >
            <Eye size={18} aria-hidden="true" />
            <span>Mở Kết Quả</span>
          </button>
        )}

        {state.revealed && canControlTurn && (
          <button
            type="button"
            className="btn btn-primary btn-block"
            style={{ minHeight: 48, minWidth: 44, width: '100%' }}
            onClick={() => onGameAction({ gameId: 'most_likely', type: 'next_prompt' })}
          >
            <ArrowRight size={18} aria-hidden="true" />
            <span>Câu Tiếp Theo</span>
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

        {!canControlTurn && (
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
            {state.revealed
              ? `Chờ ${turnPlayer?.nickname ?? 'bạn chơi'} qua câu tiếp theo...`
              : `Đã vote ${state.votedPlayerIds.length}/${room.players.length}, chờ mở kết quả`}
          </div>
        )}
      </div>
    </section>
  );
}
