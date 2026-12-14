import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Check, Crown, Eye, Pencil, SkipForward, Users } from 'lucide-react';
import { MAX_CUSTOM_PROMPT_LENGTH } from '../../../../shared/constants';
import { formatMostLikelyPrompt } from '../../../../shared/formatting';
import type { GameAction, MostLikelyState, Player, RoomSnapshot } from '../../../../shared/types';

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
  const [localChoice, setLocalChoice] = useState<{
    promptKey: string;
    targetId: string;
  } | null>(null);

  const promptKey = `${state.round}:${state.currentPrompt.id}`;
  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;

  const hasVoted = state.votedPlayerIds.includes(me.id);
  const mySelectedTargetId =
    localChoice?.promptKey === promptKey && hasVoted ? localChoice.targetId : null;
  const customPreviewText = customText.trim() ? formatMostLikelyPrompt(customText) : '';

  useEffect(() => {
    if (state.revealed) {
      setShowCustomForm(false);
    }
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

  // Compute tally from revealedVotes if revealed
  const tallyByTarget = new Map<string, Player[]>();
  if (state.revealed && state.revealedVotes) {
    for (const [voterId, targetId] of Object.entries(state.revealedVotes)) {
      const voter = room.players.find((p) => p.id === voterId);
      if (!voter) continue;
      const list = tallyByTarget.get(targetId) ?? [];
      list.push(voter);
      tallyByTarget.set(targetId, list);
    }
  }

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Ai Là Người"
    >
      {/* Round & Lead Header */}
      <div
        className="card row-between"
        style={{
          flexWrap: 'wrap',
          gap: 8,
          borderColor: isMyTurn ? 'var(--accent-primary)' : 'var(--border-subtle)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <Users size={17} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} aria-hidden="true" />
          <span className="font-display" style={{ fontWeight: 700, fontSize: 15 }}>
            {isMyTurn
              ? 'Bạn cầm trịch lượt này'
              : `Cầm trịch: ${turnPlayer?.nickname ?? 'Bạn chơi'}`}
          </span>
        </div>

        <span className="pill font-mono">Vòng {state.round}</span>
      </div>

      {/* Prompt Card */}
      <div className="card stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span className={`pill ${state.currentPrompt.isCustom ? 'pill-info' : 'pill-accent'}`}>
            {state.currentPrompt.isCustom ? 'Câu Tự Chế' : 'Bình Chọn Cả Bàn'}
          </span>
          <span className="pill font-mono">
            Đã vote: {state.votedPlayerIds.length}/{room.players.length}
          </span>
        </div>

        <div className="card-elevated" style={{ padding: 18 }}>
          <h2
            className="font-display"
            style={{
              fontSize: 20,
              fontWeight: 800,
              lineHeight: 1.38,
              color: 'var(--text-primary)',
              overflowWrap: 'anywhere'
            }}
          >
            {state.currentPrompt.text}
          </h2>
        </div>

        {!state.revealed && canControlTurn && (
          <div className="stack-sm">
            <button
              type="button"
              className="btn btn-ghost"
              style={{
                minHeight: 44,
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

      {/* Voting Grid */}
      <div className="card stack-sm">
        <h3 className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>
          {state.revealed ? 'Kết quả bình chọn' : 'Chọn 1 thành viên trên bàn'}
        </h3>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 8
          }}
        >
          {room.players.map((player) => {
            const isSelected = !state.revealed && mySelectedTargetId === player.id;
            const isWinner = state.revealed && state.winnerIds.includes(player.id);
            const votersForThisPlayer = tallyByTarget.get(player.id) ?? [];
            const playerHasVoted = state.votedPlayerIds.includes(player.id);

            return (
              <button
                key={player.id}
                type="button"
                disabled={state.revealed}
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
                  opacity: state.revealed && !isWinner ? 0.85 : 1,
                  backgroundColor: isWinner
                    ? 'var(--accent-subtle)'
                    : isSelected
                      ? 'var(--accent-subtle)'
                      : 'var(--bg-elevated)',
                  borderColor: isWinner || isSelected
                    ? 'var(--accent-primary)'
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

                  {isWinner && (
                    <Crown
                      size={15}
                      style={{ color: 'var(--accent-primary)', flexShrink: 0 }}
                      aria-hidden="true"
                    />
                  )}
                  {!state.revealed && isSelected && (
                    <Check
                      size={15}
                      style={{ color: 'var(--accent-primary)', flexShrink: 0 }}
                      aria-hidden="true"
                    />
                  )}
                </div>

                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: isWinner
                      ? 'var(--accent-primary)'
                      : playerHasVoted && !state.revealed
                        ? 'var(--status-success)'
                        : 'var(--text-muted)'
                  }}
                >
                  {state.revealed
                    ? `${votersForThisPlayer.length} phiếu${isWinner ? ' · +1 ngụm' : ''}`
                    : isSelected
                      ? 'Bạn đã chọn'
                      : playerHasVoted
                        ? 'Đã bỏ phiếu'
                        : 'Chạm để chọn'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Detailed Vote Breakdown when Revealed */}
        {state.revealed && state.revealedVotes && (
          <div className="stack-sm" style={{ paddingTop: 6 }}>
            {state.winnerIds.length === 0 ? (
              <p className="text-secondary" style={{ fontSize: 13 }}>
                Chưa có phiếu nào được bầu ở lượt này.
              </p>
            ) : (
              room.players
                .filter((p) => (tallyByTarget.get(p.id)?.length ?? 0) > 0)
                .sort(
                  (a, b) =>
                    (tallyByTarget.get(b.id)?.length ?? 0) -
                    (tallyByTarget.get(a.id)?.length ?? 0)
                )
                .map((target) => {
                  const voters = tallyByTarget.get(target.id) ?? [];
                  const isWin = state.winnerIds.includes(target.id);
                  return (
                    <div
                      key={target.id}
                      className="card-elevated"
                      style={{
                        padding: '10px 12px',
                        borderColor: isWin ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4
                      }}
                    >
                      <div className="row-between">
                        <strong style={{ fontSize: 14, color: isWin ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                          {target.nickname} ({voters.length} phiếu)
                        </strong>
                        {isWin && <span className="pill pill-accent">+1 ngụm</span>}
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>
                        Người bầu: {voters.map((v) => v.nickname).join(', ')}
                      </span>
                    </div>
                  );
                })
            )}
          </div>
        )}
      </div>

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
              : `Đã vote ${state.votedPlayerIds.length}/${room.players.length} — Chờ mở kết quả`}
          </div>
        )}
      </div>
    </section>
  );
}
