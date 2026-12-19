import { useEffect, useRef, useState } from 'react';
import type { Player } from '../../../shared/types';
import { AvatarIcon } from './TopBar';

interface AvatarTableStripProps {
  players: Player[];
  activeTurnPlayerId: string | null;
  myPlayerId: string;
}

export function AvatarTableStrip({
  players,
  activeTurnPlayerId,
  myPlayerId
}: AvatarTableStripProps) {
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip || !activeTurnPlayerId) return;
    const activeEl = strip.querySelector<HTMLElement>('[data-active-seat="true"]');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [activeTurnPlayerId]);

  if (players.length === 0) return null;

  return (
    <section
      ref={stripRef}
      className="seat-strip"
      aria-label="Các thành viên quanh bàn"
      data-testid="avatar-table-strip"
    >
      {players.map((player) => {
        const isActive = player.id === activeTurnPlayerId;
        const isMe = player.id === myPlayerId;
        return (
          <div
            key={player.id}
            data-active-seat={isActive ? 'true' : undefined}
            className={`seat-pill ${isActive ? 'seat-pill--active' : ''}`}
            style={{ opacity: player.connected ? 1 : 0.52 }}
          >
            <span
              className="seat-avatar-circle"
              style={{
                borderColor: isActive ? 'var(--accent-text)' : 'var(--border-strong)'
              }}
            >
              <AvatarIcon avatarId={player.avatarId} size={15} />
              <span
                className="seat-online-dot"
                style={{
                  backgroundColor: player.connected ? '#22c55e' : 'var(--text-muted)'
                }}
              />
            </span>
            <span className="seat-name">
              {player.nickname}
              {isMe ? ' (Bạn)' : ''}
            </span>
          </div>
        );
      })}
    </section>
  );
}

interface TurnPassTooltipProps {
  activeTurnPlayerId: string | null;
  players: Player[];
  myPlayerId: string;
}

export function TurnPassTooltip({
  activeTurnPlayerId,
  players,
  myPlayerId
}: TurnPassTooltipProps) {
  const prevTurnIdRef = useRef<string | null>(activeTurnPlayerId);
  const [visiblePlayer, setVisiblePlayer] = useState<Player | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!activeTurnPlayerId) {
      prevTurnIdRef.current = null;
      return;
    }
    if (prevTurnIdRef.current && prevTurnIdRef.current !== activeTurnPlayerId) {
      const next = players.find((p) => p.id === activeTurnPlayerId) ?? null;
      if (next) {
        setVisiblePlayer(next);
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
        }
        timerRef.current = window.setTimeout(() => {
          setVisiblePlayer(null);
          timerRef.current = null;
        }, 1450);
      }
    }
    prevTurnIdRef.current = activeTurnPlayerId;
  }, [activeTurnPlayerId, players]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!visiblePlayer) return null;
  const isMe = visiblePlayer.id === myPlayerId;

  return (
    <div className="turn-tooltip-layer" aria-live="polite" data-testid="turn-pass-tooltip">
      <div className="turn-tooltip-card">
        <AvatarIcon avatarId={visiblePlayer.avatarId} size={17} />
        <div className="turn-tooltip-meta">
          <span className="turn-tooltip-eyebrow">
            {isMe ? 'Lượt Của Bạn!' : 'Lượt Tiếp Theo'}
          </span>
          <strong className="font-display turn-tooltip-name">{visiblePlayer.nickname}</strong>
        </div>
      </div>
    </div>
  );
}
