import { useEffect, useRef, useState } from 'react';
import { Crown, Dices, Sparkles, X } from 'lucide-react';
import type { PickerEvent, Player } from '../../../shared/types';
import { sfx } from '../lib/soundHaptics';
import { AvatarIcon } from './TopBar';

interface QuickPickerOverlayProps {
  open: boolean;
  players: Player[];
  picker: PickerEvent | null;
  onSpin: (power: number) => void;
  onClose: () => void;
}

interface ForceTier {
  laps: 1 | 2 | 4 | 6;
  label: string;
  startDelayMs: number;
}

function resolveForceTier(power: number): ForceTier {
  if (power <= 25) {
    return { laps: 1, label: 'Nhẹ · 1 vòng', startDelayMs: 110 };
  }
  if (power <= 55) {
    return { laps: 2, label: 'Vừa · 2 vòng', startDelayMs: 74 };
  }
  if (power <= 85) {
    return { laps: 4, label: 'Mạnh · 4 vòng', startDelayMs: 42 };
  }
  return { laps: 6, label: 'Cực Đại · 6 vòng!', startDelayMs: 28 };
}

export function QuickPickerOverlay({
  open,
  players,
  picker,
  onSpin,
  onClose
}: QuickPickerOverlayProps) {
  const [chargePct, setChargePct] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [waitingServer, setWaitingServer] = useState(false);
  const [litIdx, setLitIdx] = useState<number>(-1);
  const [trailIdx, setTrailIdx] = useState<number>(-1);
  const [progressLabel, setProgressLabel] = useState<string>('');
  const [landedPickerId, setLandedPickerId] = useState<string | null>(null);

  const chargingRef = useRef(false);
  const chargeStartRef = useRef(0);
  const chargeValueRef = useRef(0);
  const chargeRafRef = useRef(0);
  const spinTimerRef = useRef<number | null>(null);
  const lastAnimPickerIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      chargingRef.current = false;
      window.cancelAnimationFrame(chargeRafRef.current);
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
        spinTimerRef.current = null;
      }
      setChargePct(0);
      setSpinning(false);
      setWaitingServer(false);
      setLitIdx(-1);
      setTrailIdx(-1);
      setProgressLabel('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !picker) return;
    if (picker.id === lastAnimPickerIdRef.current) return;
    lastAnimPickerIdRef.current = picker.id;
    setWaitingServer(false);

    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
    }

    const totalPlayers = Math.max(1, players.length);
    const chosenIndexRaw = players.findIndex(
      (p) => p.id === picker.chosenPlayerId || p.nickname === picker.chosenNickname
    );
    const targetIdx = chosenIndexRaw >= 0 ? chosenIndexRaw : 0;
    const power = picker.power ?? 50;
    const tier = resolveForceTier(power);
    setChargePct(power);

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || totalPlayers <= 1) {
      setLitIdx(targetIdx);
      setTrailIdx(-1);
      setSpinning(false);
      setLandedPickerId(picker.id);
      setProgressLabel(tier.label);
      sfx.spinLand();
      return;
    }

    const totalSteps = tier.laps * totalPlayers + targetIdx;
    let step = 0;
    setSpinning(true);
    setLandedPickerId(null);

    const runStep = () => {
      const curIdx = step % totalPlayers;
      const prevIdx = step > 0 ? (step - 1) % totalPlayers : -1;
      setLitIdx(curIdx);
      setTrailIdx(prevIdx);

      const curLap = Math.min(tier.laps, Math.floor(step / totalPlayers) + 1);
      const remaining = totalSteps - step;
      setProgressLabel(
        remaining <= 4 ? 'Sắp dừng...' : `Vòng ${curLap}/${tier.laps} · ${tier.label}`
      );
      sfx.spinTick();

      if (step >= totalSteps) {
        setSpinning(false);
        setTrailIdx(-1);
        setLandedPickerId(picker.id);
        sfx.spinLand();
        return;
      }

      const progress = step / totalSteps;
      let delayMs: number;
      if (remaining <= 4) {
        // Explicit dramatic final suspense hops
        const tailDelays = [600, 430, 300, 210];
        delayMs = tailDelays[remaining - 1] ?? 240;
      } else {
        delayMs = Math.round(tier.startDelayMs + Math.pow(progress, 2.2) * 180);
      }

      step += 1;
      spinTimerRef.current = window.setTimeout(runStep, delayMs);
    };

    runStep();

    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
        spinTimerRef.current = null;
      }
    };
  }, [open, picker, players]);

  if (!open) return null;

  const isLanded = Boolean(picker && landedPickerId === picker.id && !spinning);
  const currentTier = resolveForceTier(chargePct || 50);

  const startCharge = () => {
    if (spinning || waitingServer || chargingRef.current) return;
    chargingRef.current = true;
    chargeStartRef.current = performance.now();
    chargeValueRef.current = 10;
    setChargePct(10);

    const tick = () => {
      if (!chargingRef.current) return;
      const elapsed = performance.now() - chargeStartRef.current;
      const nextPct = Math.min(100, 10 + (elapsed / 1350) * 90);
      chargeValueRef.current = nextPct;
      setChargePct(nextPct);
      chargeRafRef.current = window.requestAnimationFrame(tick);
    };
    chargeRafRef.current = window.requestAnimationFrame(tick);
  };

  const releaseCharge = () => {
    if (!chargingRef.current) return;
    chargingRef.current = false;
    window.cancelAnimationFrame(chargeRafRef.current);
    const elapsed = performance.now() - chargeStartRef.current;
    // Quick tap defaults cleanly to Vừa (50% -> 2 laps) so short clicks feel great too
    const finalPower = elapsed < 180 ? 50 : Math.round(chargeValueRef.current);
    setChargePct(finalPower);
    setWaitingServer(true);
    onSpin(finalPower);
  };

  return (
    <div
      className="drawer-backdrop drawer-backdrop--center"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !spinning) onClose();
      }}
    >
      <section
        className="modal-dialog stack-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-picker-title"
        data-testid="quick-picker-overlay"
      >
        <div className="sheet-header">
          <h2 id="quick-picker-title" className="sheet-title">
            <Dices size={20} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
            <span>Đèn Spotlight Toàn Bàn</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Đóng vòng quay"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="picker-spotlight">
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
            <span className="pill pill-champagne">
              {picker ? `${picker.triggeredByNickname} quay cho cả bàn` : 'Chọn ngẫu nhiên cả bàn'}
            </span>
            {progressLabel && (
              <span className="pill pill-accent font-mono">{progressLabel}</span>
            )}
          </div>

          <div className="chase-grid" aria-label="Danh sách thành viên vòng quay">
            {players.map((p, idx) => {
              const isWin = isLanded && idx === litIdx;
              const isLit = spinning && idx === litIdx;
              const isTrail = spinning && idx === trailIdx && idx !== litIdx;
              return (
                <div
                  key={p.id}
                  className={`chase-tile ${
                    isWin
                      ? 'chase-tile--win'
                      : isLit
                        ? 'chase-tile--lit'
                        : isTrail
                          ? 'chase-tile--trail'
                          : ''
                  }`}
                >
                  <AvatarIcon avatarId={p.avatarId} size={18} />
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: '100%'
                    }}
                  >
                    {p.nickname}
                  </span>
                  {isWin && (
                    <Crown
                      size={13}
                      style={{ color: 'var(--champagne)' }}
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="stack-sm" style={{ gap: 6 }}>
            <div className="row-between" style={{ fontSize: 12, fontWeight: 700 }}>
              <span className="text-secondary">
                Lực quay:{' '}
                <strong style={{ color: 'var(--champagne)' }}>
                  {chargePct > 0 ? currentTier.label : 'Nhấn giữ để nạp lực'}
                </strong>
              </span>
              <span className="font-mono">{Math.round(chargePct)}%</span>
            </div>
            <div className="power-track">
              <div className="power-fill" style={{ width: `${chargePct}%` }} />
            </div>
            <div className="power-ticks" aria-hidden="true">
              <span className={chargePct > 0 && chargePct <= 25 ? 'power-tick--active' : ''}>
                1v · Nhẹ
              </span>
              <span className={chargePct > 25 && chargePct <= 55 ? 'power-tick--active' : ''}>
                2v · Vừa
              </span>
              <span className={chargePct > 55 && chargePct <= 85 ? 'power-tick--active' : ''}>
                4v · Mạnh
              </span>
              <span className={chargePct > 85 ? 'power-tick--active' : ''}>
                6v · Cực Đại
              </span>
            </div>
          </div>

          <div style={{ textAlign: 'center', fontSize: 13 }}>
            {isLanded && picker ? (
              <span className="pill pill-accent">
                <Sparkles size={14} aria-hidden="true" />
                <span>Chốt hạ: {picker.chosenNickname} lên sóng!</span>
              </span>
            ) : spinning || waitingServer ? (
              <span className="text-secondary">Đèn đang rượt quanh bàn...</span>
            ) : (
              <span className="text-muted">
                Giữ càng lâu đèn chạy càng nhiều vòng (tới 6 vòng!)
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={spinning || waitingServer || players.length === 0}
          onPointerDown={startCharge}
          onPointerUp={releaseCharge}
          onPointerLeave={releaseCharge}
          onClick={(e) => {
            if (e.detail === 0 && !spinning && !waitingServer) {
              setChargePct(50);
              setWaitingServer(true);
              onSpin(50);
            }
          }}
          data-testid="spin-picker-action-btn"
        >
          <Dices size={18} aria-hidden="true" />
          <span>
            {spinning || waitingServer
              ? 'Đang Quay...'
              : 'Nhấn Giữ Nạp Lực · Nhả Để Quay'}
          </span>
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-block"
          onClick={onClose}
        >
          <span>Đóng</span>
        </button>
      </section>
    </div>
  );
}
