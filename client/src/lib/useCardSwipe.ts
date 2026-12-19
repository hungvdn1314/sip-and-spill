import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

interface UseCardSwipeOptions {
  enabled: boolean;
  tilt3d?: boolean;
  thresholdPx?: number;
  onSwipeNext: () => void;
}

/**
 * Ref-driven pointer drag/swipe physics for physical cards without React re-renders per frame.
 */
export function useCardSwipe<T extends HTMLElement>({
  enabled,
  tilt3d = false,
  thresholdPx = 72,
  onSwipeNext
}: UseCardSwipeOptions) {
  const cardRef = useRef<T | null>(null);
  const startXRef = useRef(0);
  const dxRef = useRef(0);
  const draggingRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const resetTransform = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transition =
      'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease';
    el.style.transform = 'translateX(0px) rotate(0deg)';
    el.style.opacity = '1';
  };

  const onPointerDown = (e: ReactPointerEvent<T>) => {
    if (!enabled) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, input, textarea, select, a, [role="button"]')) {
      return;
    }
    draggingRef.current = true;
    setDragging(true);
    startXRef.current = e.clientX;
    dxRef.current = 0;
    const el = cardRef.current;
    if (el) {
      el.style.transition = 'none';
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic pointers
      }
    }
  };

  const onPointerMove = (e: ReactPointerEvent<T>) => {
    if (!draggingRef.current || !enabled) return;
    const el = cardRef.current;
    if (!el) return;
    const dx = e.clientX - startXRef.current;
    dxRef.current = dx;
    const clamped = Math.max(-135, Math.min(135, dx));
    const rot = clamped * 0.06;
    const tilt = tilt3d ? clamped * 0.08 : 0;
    el.style.transform = `translateX(${clamped}px) rotate(${rot}deg) rotateY(${tilt}deg)`;
    el.style.opacity = String(Math.max(0.58, 1 - Math.abs(clamped) / 280));
  };

  const finishDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    const dx = dxRef.current;
    const el = cardRef.current;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (enabled && Math.abs(dx) >= thresholdPx) {
      if (el && !reduced) {
        const dir = dx > 0 ? 1 : -1;
        el.style.transition = 'transform 160ms ease-out, opacity 160ms ease-out';
        el.style.transform = `translateX(${dir * 180}px) rotate(${dir * 10}deg)`;
        el.style.opacity = '0';
        window.setTimeout(() => {
          onSwipeNext();
        }, 145);
      } else {
        onSwipeNext();
      }
      return;
    }

    resetTransform();
  };

  return {
    cardRef,
    dragging,
    swipeHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag
    }
  };
}
