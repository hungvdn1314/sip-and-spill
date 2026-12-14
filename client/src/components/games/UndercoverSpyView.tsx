import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Crown,
  Eye,
  EyeOff,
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

  useEffect(() => {
    setShowSecret(false);
  }, [state.round, state.stage]);

  useEffect(() => {
    if (state.stage !== 'voting') {
      setSelectedVoteId(null);
    }
  }, [state.round, state.stage]);

  const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId) ?? null;
  const isMyTurn = state.turnPlayerId === me.id;
  const canControlTurn = isMyTurn || isHost;

  const aliveSet = new Set(state.alivePlayerIds);
  const alivePlayers = room.players.filter((p) => aliveSet.has(p.id));
  const amAlive = aliveSet.has(me.id);
  const hasVoted = state.votedPlayerIds.includes(me.id);

  // Tally votes for reveal stage
  const tallyByTarget = new Map<string, Player[]>();
  if (state.revealedVotes) {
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
      aria-label="Gián Điệp Bàn Nhậu"
    >
      {/* Header Banner */}
      <div
        className="card stack-sm"
        style={{
          borderColor:
            state.stage === 'finished'
              ? 'var(--accent-primary)'
              : 'var(--border-subtle)'
        }}
      >
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Eye size={18} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} aria-hidden="true" />
            <span className="font-display" style={{ fontWeight: 800, fontSize: 16 }}>
              Gián Điệp Bàn Nhậu
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="pill font-mono">Vòng {state.round}</span>
            <span className="pill pill-accent font-mono">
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
          <span>Gợi ý: Gián Điệp Bàn Nhậu chơi cuốn nhất khi có từ 3–10 người trên bàn!</span>
        </div>
      )}

      {/* Secret Word Card (Hidden by default to prevent peeking) */}
      {state.stage !== 'finished' && (
        <div className="card stack-sm" style={{ borderColor: 'rgba(245, 158, 11, 0.45)' }}>
          {state.mySecret ? (
            <>
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <span className="pill pill-accent">Từ Khóa Bí Mật Của Bạn</span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Che màn hình khỏi người bên cạnh
                </span>
              </div>

              {showSecret ? (
                <div
                  className="card-elevated"
                  style={{
                    padding: '18px 14px',
                    textAlign: 'center',
                    borderColor: 'var(--accent-primary)',
                    backgroundColor: 'var(--accent-subtle)'
                  }}
                >
                  <div
                    className="font-display"
                    data-testid="secret-word-value"
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: 'var(--accent-primary)',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {state.mySecret.word}
                  </div>
                </div>
              ) : (
                <div
                  className="card-elevated"
                  style={{
                    padding: '16px 14px',
                    textAlign: 'center',
                    fontSize: 14,
                    color: 'var(--text-secondary)'
                  }}
                >
                  Chạm nút bên dưới để xem từ khóa của bạn
                </div>
              )}

              <button
                type="button"
                data-testid="toggle-secret-word-btn"
                className="btn btn-secondary btn-block"
                style={{ minHeight: 52, minWidth: 44, width: '100%' }}
                onClick={() => setShowSecret((prev) => !prev)}
              >
                {showSecret ? (
                  <>
                    <EyeOff size={18} aria-hidden="true" />
                    <span>Ẩn Từ Khóa</span>
                  </>
                ) : (
                  <>
                    <Eye size={18} aria-hidden="true" />
                    <span>Hiện Từ Của Tôi</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <p className="text-secondary" style={{ fontSize: 14 }}>
              Bạn vào bàn giữa ván này — hãy theo dõi cùng mọi người và đợi ván tiếp theo nhé!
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
              Bạn đã bị loại khỏi vòng này — đang chờ những người còn lại bỏ phiếu.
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
                      ? 'var(--accent-primary)'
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
                        style={{ color: 'var(--accent-primary)', flexShrink: 0 }}
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: isSelected
                        ? 'var(--accent-primary)'
                        : playerVoted
                          ? 'var(--status-success)'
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
              <span>Lật Phiếu & Chốt Kết Quả</span>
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
              Đã vote {state.votedPlayerIds.length}/{alivePlayers.length} — Chờ lật phiếu...
            </div>
          )}
        </div>
      )}

      {/* Stage 3: Reveal (when match continues) */}
      {state.stage === 'reveal' && (
        <div className="card stack-md">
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
                {state.lastEliminated.nickname} bị loại (+2 ngụm)!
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
                Thân phận: {state.lastEliminated.role === 'spy' ? 'CHÍNH LÀ GIÁN ĐIỆP!' : 'Dân Thường vô tội'}
              </div>
            </div>
          ) : null}

          {state.revealedVotes && (
            <div className="stack-sm">
              {Array.from(tallyByTarget.entries()).map(([targetId, voters]) => {
                const target = room.players.find((p) => p.id === targetId);
                if (!target) return null;
                return (
                  <div key={targetId} className="card-elevated" style={{ padding: '10px 12px' }}>
                    <div className="row-between">
                      <strong style={{ fontSize: 14 }}>
                        {target.nickname} ({voters.length} phiếu)
                      </strong>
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
          className="card stack-md"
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
                {entry.nickname} ({entry.role === 'spy' ? 'Gián Điệp' : 'Dân Thường'})
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
