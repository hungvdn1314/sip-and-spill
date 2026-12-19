const SOUND_PREF_KEY = 'sip-and-spill:sound-enabled';

let audioCtx: AudioContext | null = null;

function readInitialPref(): boolean {
  try {
    if (typeof window === 'undefined') return true;
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    return raw === null ? true : raw !== 'false';
  } catch {
    return true;
  }
}

let soundEnabled = readInitialPref();

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function setSoundEnabled(next: boolean): void {
  soundEnabled = next;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SOUND_PREF_KEY, next ? 'true' : 'false');
    }
  } catch {
    // Ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') {
    return null;
  }
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) {
    return null;
  }
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore unlock failures
  }
}

function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

function pulseVibrate(pattern: number | number[]): void {
  if (prefersReducedMotion()) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration calls
  }
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // Ignore Web Audio errors on restricted devices
  }
}

export const sfx = {
  tap(): void {
    pulseVibrate(10);
    playTone(520, 420, 0.05, 'triangle', 0.05);
  },

  cardFlip(): void {
    pulseVibrate(22);
    playTone(320, 640, 0.09, 'triangle', 0.07);
    playTone(740, 880, 0.08, 'sine', 0.05, 0.05);
  },

  tick(): void {
    pulseVibrate(18);
    playTone(680, 660, 0.06, 'sine', 0.07);
  },

  go(): void {
    pulseVibrate([40, 30, 50]);
    playTone(523.25, 783.99, 0.14, 'triangle', 0.1);
    playTone(1046.5, 1046.5, 0.22, 'sine', 0.09, 0.09);
  },

  cheers(): void {
    pulseVibrate([35, 30, 45]);
    playTone(880, 1174.66, 0.16, 'sine', 0.09);
    playTone(1318.5, 1567.98, 0.24, 'triangle', 0.07, 0.08);
  },

  reveal(): void {
    pulseVibrate([25, 25, 45]);
    playTone(392, 523.25, 0.12, 'triangle', 0.08);
    playTone(659.25, 783.99, 0.18, 'sine', 0.08, 0.08);
  },

  spinTick(): void {
    pulseVibrate(8);
    playTone(600, 520, 0.04, 'triangle', 0.045);
  },

  spinLand(): void {
    pulseVibrate([35, 30, 60]);
    playTone(587.33, 880, 0.16, 'triangle', 0.09);
    playTone(1174.66, 1174.66, 0.22, 'sine', 0.08, 0.1);
  }
};
