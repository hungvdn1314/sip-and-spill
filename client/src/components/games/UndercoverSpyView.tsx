import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  Crown,
  Eye,
  EyeOff,
  Lock,
  RotateCcw,
  Shield,
  Skull,
  Users
} from 'lucide-react';
import type {
  GameAction,
  Player,
  RoomSnapshot,
  UndercoverSpyState
} from '../../../../shared/types';
import { sfx } from '../../lib/soundHaptics';

interface UndercoverSpyViewProps {
  state: UndercoverSpyState;
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onGameAction: (action: GameAction) => void;
}

export function UndercoverSpyView({
  state,
  room,
  me,
  isHost,
  onGameAction
}: UndercoverSpyViewProps) {
  const [showSecret, setShowSecret] = useState(false);
  const [selectedVoteId, setSelectedVoteId] = useState<string | null>(null);
  const [mrWhiteGuessInput, setMrWhiteGuessInput] = useState('');
  const [barsReady, setBarsReady] = useState(false);
  const pressStartAtRef = useRef<number>(0);
  const holdHideArmedRef = useRef(false);
  const prevStageRef = useRef(state.stage);

  useEffect(() => {
    setShowSecret(false);
  }, [state.round, state.stage]);

  useEffect(() => {
    if (!showSecret) return;
    const autoHide = window.setTimeout(() => {
      setShowSecret(false);
    }, 5000);
    return () => window.clearTimeout(autoHide);
  }, [showSecret]);

  useEffect(() => {
    if (state.stage !== 'voting') {
      setSelectedVoteId(null);
    }
    if (
      (state.stage === 'reveal' || state.stage === 'finished' || state.stage === 'mr_white_guess') &&
      prevStageRef.current !== state.stage
    ) {
      sfx.reveal();
    }
    prevStageRef.current = state.stage;

    if (state.stage === 'reveal') {
      setBarsReady(false);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setBarsReady(true));
      });
      return () => window.cancelAnimationFrame(raf);
    }
    setBarsReady(false);
  }, [state.round, state.stage]);

  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;

  const aliveSet = new Set(state.alivePlayerIds);
  const alivePlayers = room.players.filter((p) => aliveSet.has(p.id));
  const amAlive = aliveSet.has(me.id);
  const hasVoted = state.votedPlayerIds.includes(me.id);

  const tallyByTarget = new Map<string, Player[]>();
  let totalVotesCount = 0;
  if (state.revealedVotes) {
    for (const [voterId, targetId] of Object.entries(state.revealedVotes)) {
      const voter = room.players.find((p) => p.id === voterId);
      if (!voter) continue;
      const list = tallyByTarget.get(targetId) ?? [];
      list.push(voter);
      tallyByTarget.set(targetId, list);
      totalVotesCount += 1;
    }
  }

  let maxVotes = 0;
  for (const list of tallyByTarget.values()) {
    if (list.length > maxVotes) maxVotes = list.length;
  }

  return (
    <section
      className="stack-md"
      style={{ width: '100%', minWidth: 0 }}
      aria-label="Gián Điệp Bàn Nhậu"
    >
      {/* Compact Header Banner */}
      <div
        className="card stack-sm"
        style={{
          padding: '12px 14px',
          borderColor:
            state.stage === 'finished'
              ? 'var(--accent-border)'
              : 'var(--border-subtle)'
        }}
      >
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Eye size={18} style={{ color: 'var(--accent-text)', flexShrink: 0 }} aria-hidden="true" />
            <span className="font-display" style={{ fontWeight: 800, fontSize: 17 }}>
              Gián Điệp Bàn Nhậu
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="pill font-mono">Vòng {state.round}</span>
            <span className="pill pill-champagne font-mono">
              Còn {alivePlayers.length} người
            </span>
          </div>
        </div>

        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Chủ đề: <strong style={{ color: 'var(--text-primary)' }}>{state.category}</strong>
          </span>
          <span className="pill pill-danger font-mono">
            {state.spyCount} Gián Điệp ẩn mình
          </span>
        </div>
      </div>

      {room.players.length < 3 && (
        <div className="toast-banner toast-banner--info" role="status">
          <span>Gợi ý: Gián Điệp Bàn Nhậu chơi cuốn nhất khi có từ 3 đến 10 người trên bàn!</span>
        </div>
      )}

      {/* Secret Word Card — Style 1 Symmetric Velvet Curtain Peek (Simultaneous across all phones) */}
      {state.stage !== 'finished' && (
        <div className="spy-envelope-card">
          {state.mySecret ? (
            <>
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <span className="pill pill-accent">
                  {state.mySecret.isMrWhite ? 'Vai Trò Đặc Biệt' : 'Từ Khóa Bí Mật Của Bạn'}
                </span>
                <span className="pill pill-champagne" style={{ fontSize: 11 }}>
                  Cả bàn mở xem đồng thời
                </span>
              </div>

              <div
                className={`secret-stage ${showSecret ? 'secret-stage--open' : ''}`}
                onPointerDown={() => {
                  pressStartAtRef.current = Date.now();
                  if (!showSecret) {
                    holdHideArmedRef.current = true;
                    setShowSecret(true);
                  } else {
                    holdHideArmedRef.current = false;
                  }
                }}
                onPointerUp={() => {
                  if (holdHideArmedRef.current && Date.now() - pressStartAtRef.current >= 260) {
                    setShowSecret(false);
                    holdHideArmedRef.current = false;
                  }
                }}
                onPointerLeave={() => {
                  if (holdHideArmedRef.current && Date.now() - pressStartAtRef.current >= 260) {
                    setShowSecret(false);
                    holdHideArmedRef.current = false;
                  }
                }}
                onClick={(e) => {
                  if (e.detail === 0 || !holdHideArmedRef.current) {
                    setShowSecret((prev) => !prev);
                  }
                  holdHideArmedRef.current = false;
                }}
              >
                <div className="secret-underlay">
                  <span className="pill pill-champagne">
                    {state.mySecret.isMrWhite ? 'KẺ TRẮNG TAY' : 'CHỈ MÌNH BẠN THẤY'}
                  </span>
                  <div
                    className="font-display"
                    data-testid="secret-word-value"
                    style={{
                      fontSize: 25,
                      fontWeight: 800,
                      color: 'var(--champagne)',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {state.mySecret.isMrWhite
                      ? 'BẠN LÀ MR. WHITE (TRẮNG TAY)'
                      : state.mySecret.word}
                  </div>
                  {state.mySecret.isMrWhite ? (
                    <p className="text-secondary" style={{ fontSize: 12 }}>
                      Bạn không có từ khóa! Hãy nghe mô tả của cả bàn để hòa nhập và đoán đúng từ Dân Thường nếu bị loại.
                    </p>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Tự kéo rèm đóng sau 5 giây hoặc chạm để hạ rèm ngay
                    </span>
                  )}
                </div>

                <div className="curtain-cover" aria-hidden="true">
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 14,
                      backgroundColor: 'var(--accent-subtle)',
                      border: '1px solid var(--accent-border)',
                      color: 'var(--champagne)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <Lock size={22} />
                  </div>
                  <strong className="font-display" style={{ fontSize: 18 }}>
                    Nhấn Giữ Hoặc Chạm Để Vén Rèm
                  </strong>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: '30ch' }}>
                    Mỗi máy đều tự mở từ khóa riêng cùng lúc, không phải chờ lượt.
                  </span>
                </div>
              </div>

              <button
                type="button"
                data-testid="toggle-secret-word-btn"
                className="btn btn-secondary btn-block"
                style={{ minHeight: 48, minWidth: 44, width: '100%' }}
                onClick={() => setShowSecret((prev) => !prev)}
              >
                {showSecret ? (
                  <>
                    <EyeOff size={18} aria-hidden="true" />
                    <span>Hạ Rèm Ẩn Từ Khóa</span>
                  </>
                ) : (
                  <>
                    <Eye size={18} aria-hidden="true" />
                    <span>Kéo Rèm Xem Từ Khóa</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <p className="text-secondary" style={{ fontSize: 14 }}>
              Bạn vào bàn giữa ván này, hãy theo dõi cùng mọi người và đợi ván tiếp theo nhé!
            </p>
          )}
        </div>
      )}

      {/* Stage 1: Describe */}
      {state.stage === 'describe' && (
        <div className="card stack-md">
          <div className="stack-sm">
            <h2 className="font-display" style={{ fontSize: 17, fontWeight: 800 }}>
              Lượt Mô Tả Quanh Bàn
            </h2>
            <p className="text-secondary" style={{ fontSize: 13 }}>
              Lần lượt từng người mô tả 1 câu ngắn về từ khóa của mình (không nói thẳng tên từ).
              Gián Điệp hãy lắng nghe thật kỹ để hòa nhập!
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {state.speakOrder.map((playerId, idx) => {
              const p = room.players.find((item) => item.id === playerId);
              if (!p) return null;
              return (
                <span key={playerId} className="pill">
                  #{idx + 1} {p.nickname}
                </span>
              );
            })}
          </div>

          {canControlTurn ? (
            <button
              type="button"
              data-testid="spy-open-voting-btn"
              className="btn btn-primary btn-block"
              style={{ minHeight: 48, minWidth: 44, width: '100%' }}
              onClick={() =>
                onGameAction({ gameId: 'undercover_spy', type: 'open_voting' })
              }
            >
              <Users size={18} aria-hidden="true" />
              <span>Mở Bỏ Phiếu Tìm Gián Điệp</span>
            </button>
          ) : (
            <div
              className="card-elevated"
              style={{
                padding: '12px 14px',
                textAlign: 'center',
                fontSize: 14,
                color: 'var(--text-secondary)'
              }}
            >
              Đang chờ {turnPlayer?.nickname ?? 'chủ bàn'} mở bỏ phiếu...
            </div>
          )}
        </div>
      )}

      {/* Stage 2: Voting */}
      {state.stage === 'voting' && (
        <div className="card stack-md">
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="font-display" style={{ fontSize: 17, fontWeight: 800 }}>
              Ai Là Gián Điệp?
            </h2>
            <span className="pill font-mono">
              Đã vote: {state.votedPlayerIds.length}/{alivePlayers.length}
            </span>
          </div>

          {!amAlive && (
            <p className="text-secondary" style={{ fontSize: 13 }}>
              Bạn đã bị loại khỏi vòng này. Đang chờ những người còn lại bỏ phiếu.
            </p>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8
            }}
          >
            {alivePlayers.map((player) => {
              const isSelf = player.id === me.id && alivePlayers.length > 1;
              const isSelected = hasVoted && selectedVoteId === player.id;
              const playerVoted = state.votedPlayerIds.includes(player.id);

              return (
                <button
                  key={player.id}
                  type="button"
                  disabled={!amAlive || isSelf}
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
                  onClick={() => {
                    setSelectedVoteId(player.id);
                    onGameAction({
                      gameId: 'undercover_spy',
                      type: 'cast_vote',
                      targetPlayerId: player.id
                    });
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
                        : playerVoted
                          ? 'var(--status-success-text)'
                          : 'var(--text-muted)'
                    }}
                  >
                    {isSelf
                      ? 'Chính bạn'
                      : isSelected
                        ? 'Bạn đã chọn'
                        : playerVoted
                          ? 'Đã bỏ phiếu'
                          : 'Chạm để nghi ngờ'}
                  </span>
                </button>
              );
            })}
          </div>

          {canControlTurn ? (
            <button
              type="button"
              data-testid="spy-reveal-votes-btn"
              className="btn btn-primary btn-block"
              style={{ minHeight: 48, minWidth: 44, width: '100%' }}
              onClick={() =>
                onGameAction({ gameId: 'undercover_spy', type: 'reveal_votes' })
              }
            >
              <Eye size={18} aria-hidden="true" />
              <span>Lật Phiếu &amp; Chốt Kết Quả</span>
            </button>
          ) : (
            <div
              className="card-elevated"
              style={{
                padding: '12px 14px',
                textAlign: 'center',
                fontSize: 14,
                color: 'var(--text-secondary)'
              }}
            >
              Đã vote {state.votedPlayerIds.length}/{alivePlayers.length}, đang chờ lật phiếu...
            </div>
          )}
        </div>
      )}

      {/* Stage 2.5: Mr. White Last-Chance Guess */}
      {state.stage === 'mr_white_guess' && (
        <div
          className="card stack-md reveal-drama"
          style={{
            borderColor: 'var(--champagne-border)',
            backgroundColor: 'var(--accent-subtle)'
          }}
        >
          <span className="pill pill-champagne" style={{ alignSelf: 'center' }}>
            Kẻ Trắng Tay (Mr. White) Lên Tiếng!
          </span>
          <h2 className="font-display" style={{ fontSize: 20, fontWeight: 800, textAlign: 'center' }}>
            {state.lastEliminated?.nickname ?? 'Mr. White'} vừa bị lộ thân phận!
          </h2>
          <p className="text-secondary" style={{ fontSize: 13, textAlign: 'center' }}>
            Cơ hội cuối: đoán đúng từ khóa của Dân Thường để lật kèo chiến thắng cả bàn!
          </p>

          {me.id === state.mrWhiteGuessTargetId || isHost ? (
            <form
              className="stack-sm"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                const cleaned = mrWhiteGuessInput.trim();
                if (!cleaned) return;
                onGameAction({
                  gameId: 'undercover_spy',
                  type: 'mr_white_guess',
                  guess: cleaned
                });
                setMrWhiteGuessInput('');
              }}
            >
              <input
                type="text"
                className="input"
                placeholder="Nhập từ khóa bạn đoán của Dân Thường..."
                aria-label="Đáp án đoán từ khóa của Mr. White"
                value={mrWhiteGuessInput}
                onChange={(e) => setMrWhiteGuessInput(e.target.value)}
                data-testid="mr-white-guess-input"
              />
              <button
                type="submit"
                className="btn btn-primary btn-block"
                disabled={mrWhiteGuessInput.trim().length === 0}
                data-testid="mr-white-guess-submit-btn"
              >
                Chốt Đáp Án Lật Kèo!
              </button>
            </form>
          ) : (
            <div className="card-elevated" style={{ padding: '12px', textAlign: 'center', fontSize: 13 }}>
              Đang chờ {state.lastEliminated?.nickname ?? 'Mr. White'} đoán từ khóa Dân Thường...
            </div>
          )}
        </div>
      )}

      {/* Stage 3: Reveal — Style B Winner Spotlight Bars */}
      {state.stage === 'reveal' && (
        <div className="card stack-md reveal-drama">
          {state.lastRoundTied ? (
            <div
              className="card-elevated"
              style={{
                padding: '14px 16px',
                borderColor: 'var(--accent-primary)',
                backgroundColor: 'var(--accent-subtle)',
                textAlign: 'center'
              }}
            >
              <h2 className="font-display" style={{ fontSize: 18, fontWeight: 800 }}>
                Phiếu Hòa! Không Ai Bị Loại
              </h2>
              <p className="text-secondary" style={{ fontSize: 13, marginTop: 4 }}>
                Cả bàn giữ nguyên đội hình và bước sang vòng mô tả tiếp theo.
              </p>
            </div>
          ) : state.lastEliminated ? (
            <div
              className="card-elevated"
              style={{
                padding: '14px 16px',
                borderColor:
                  state.lastEliminated.role === 'spy'
                    ? 'var(--status-success)'
                    : 'var(--status-danger)',
                backgroundColor:
                  state.lastEliminated.role === 'spy'
                    ? 'rgba(34, 197, 94, 0.12)'
                    : 'rgba(239, 68, 68, 0.12)',
                textAlign: 'center'
              }}
            >
              <div
                className="font-display"
                style={{ fontSize: 18, fontWeight: 800 }}
              >
                {state.lastEliminated.nickname} bị loại khỏi vòng này!
              </div>
              <div
                style={{
                  marginTop: 6,
                  fontSize: 14,
                  fontWeight: 700,
                  color:
                    state.lastEliminated.role === 'spy' ? '#86EFAC' : '#FCA5A5'
                }}
              >
                Thân phận:{' '}
                {state.lastEliminated.role === 'mr_white'
                  ? 'MR. WHITE (Đoán trượt từ khóa)'
                  : state.lastEliminated.role === 'spy'
                    ? 'CHÍNH LÀ GIÁN ĐIỆP!'
                    : 'Dân Thường vô tội'}
              </div>
            </div>
          ) : null}

          {state.revealedVotes && (
            <div className="stack-sm">
              {Array.from(tallyByTarget.entries())
                .sort((a, b) => b[1].length - a[1].length)
                .map(([targetId, voters]) => {
                  const target = room.players.find((p) => p.id === targetId);
                  if (!target) return null;
                  const isTop = maxVotes > 0 && voters.length === maxVotes;
                  const pct =
                    totalVotesCount > 0 ? Math.round((voters.length / totalVotesCount) * 100) : 0;
                  return (
                    <div
                      key={targetId}
                      className={`vote-row ${isTop ? 'vote-row--winner' : 'vote-row--dim'}`}
                    >
                      <div className="row-between">
                        <strong style={{ fontSize: 14, color: isTop ? 'var(--champagne)' : 'var(--text-primary)' }}>
                          {target.nickname}
                        </strong>
                        <span className="font-mono" style={{ fontSize: 13, fontWeight: 700 }}>
                          {voters.length} phiếu ({pct}%)
                        </span>
                      </div>
                      <div className="vote-track">
                        <div className="vote-fill" style={{ width: barsReady ? `${pct}%` : '0%' }} />
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>
                        Người bầu: {voters.map((v) => v.nickname).join(', ')}
                      </span>
                    </div>
                  );
                })}
            </div>
          )}

          {canControlTurn ? (
            <button
              type="button"
              data-testid="spy-next-round-btn"
              className="btn btn-primary btn-block"
              style={{ minHeight: 48, minWidth: 44, width: '100%' }}
              onClick={() =>
                onGameAction({ gameId: 'undercover_spy', type: 'next_round' })
              }
            >
              <ArrowRight size={18} aria-hidden="true" />
              <span>Sang Vòng Mô Tả Tiếp Theo</span>
            </button>
          ) : (
            <div
              className="card-elevated"
              style={{
                padding: '12px 14px',
                textAlign: 'center',
                fontSize: 14,
                color: 'var(--text-secondary)'
              }}
            >
              Chờ {turnPlayer?.nickname ?? 'chủ bàn'} sang vòng tiếp theo...
            </div>
          )}
        </div>
      )}

      {/* Stage 4: Finished */}
      {state.stage === 'finished' && state.revealedSummary && (
        <div
          className="card stack-md reveal-drama"
          style={{
            borderColor: 'var(--accent-primary)',
            backgroundColor: 'var(--accent-subtle)'
          }}
        >
          <div style={{ textAlign: 'center' }} className="stack-sm">
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                margin: '0 auto',
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {state.winnerFaction === 'civilians' ? (
                <Shield size={24} aria-hidden="true" />
              ) : (
                <Crown size={24} aria-hidden="true" />
              )}
            </div>
            <h2 className="font-display" style={{ fontSize: 21, fontWeight: 800 }}>
              {state.winnerFaction === 'civilians'
                ? 'Phe Dân Thường Chiến Thắng!'
                : state.winnerFaction === 'mr_white'
                  ? 'Mr. White Đoán Trúng & Lật Kèo Thắng!'
                  : 'Phe Gián Điệp Lật Kèo Thắng!'}
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8
            }}
          >
            <div className="card-elevated" style={{ padding: '12px', textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Từ Dân Thường</div>
              <strong style={{ fontSize: 16, color: '#86EFAC', overflowWrap: 'anywhere' }}>
                {state.revealedSummary.civilianWord}
              </strong>
            </div>

            <div className="card-elevated" style={{ padding: '12px', textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Từ Gián Điệp</div>
              <strong style={{ fontSize: 16, color: '#FCA5A5', overflowWrap: 'anywhere' }}>
                {state.revealedSummary.spyWord}
              </strong>
            </div>
          </div>

          <div className="card-elevated stack-sm" style={{ padding: '12px' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
              Danh tính Gián Điệp ván này:
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {state.revealedSummary.spyPlayerIds.map((spyId) => {
                const spyPlayer = room.players.find((p) => p.id === spyId);
                return (
                  <span key={spyId} className="pill pill-danger">
                    {spyPlayer?.nickname ?? 'Gián Điệp'}
                  </span>
                );
              })}
              {state.revealedSummary.mrWhitePlayerId && (
                <span className="pill pill-champagne">
                  {room.players.find((p) => p.id === state.revealedSummary?.mrWhitePlayerId)?.nickname ?? 'Mr. White'} (Mr. White)
                </span>
              )}
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              data-testid="spy-new-match-btn"
              className="btn btn-primary btn-block"
              style={{ minHeight: 48, minWidth: 44, width: '100%' }}
              onClick={() =>
                onGameAction({ gameId: 'undercover_spy', type: 'new_match' })
              }
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>Chơi Ván Gián Điệp Mới</span>
            </button>
          ) : (
            <div style={{ textAlign: 'center', fontSize: 14, color: 'var(--text-secondary)' }}>
              Chờ chủ bàn chia từ khóa ván mới...
            </div>
          )}
        </div>
      )}

      {/* Eliminated Players Strip */}
      {state.eliminatedPlayers.length > 0 && (
        <div className="card stack-sm">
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
            <Skull size={15} aria-hidden="true" />
            <span>Đã lộ thân phận ({state.eliminatedPlayers.length})</span>
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {state.eliminatedPlayers.map((entry) => (
              <span
                key={entry.playerId}
                className={`pill ${entry.role === 'spy' ? 'pill-success' : 'pill-danger'}`}
              >
                {entry.nickname} (
                {entry.role === 'mr_white'
                  ? 'Mr. White'
                  : entry.role === 'spy'
                    ? 'Gián Điệp'
                    : 'Dân Thường'}
                )
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
