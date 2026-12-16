import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export function isInAppWebView(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  return /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|MicroMessenger/i.test(ua);
}

/**
 * Giữ màn hình điện thoại không tự tắt khi người chơi đang mở bàn tiệc,
 * tự động xin lại Wake Lock mỗi khi người chơi quay lại tab/ứng dụng.
 */
export function useRoomWakeLock(enabled: boolean): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || typeof document === 'undefined') {
      if (sentinelRef.current) {
        const prev = sentinelRef.current;
        sentinelRef.current = null;
        void prev.release().catch(() => {});
      }
      return;
    }

    const nav = navigator as unknown as NavigatorWithWakeLock;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      return;
    }

    let cancelled = false;

    const requestLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') {
        return;
      }
      if (sentinelRef.current && !sentinelRef.current.released) {
        return;
      }
      try {
        const sentinel = await nav.wakeLock!.request('screen');
        if (cancelled) {
          void sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
      } catch {
        // Trình duyệt hoặc chế độ tiết kiệm pin từ chối Wake Lock -> bỏ qua an toàn
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    };

    void requestLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinelRef.current) {
        const prev = sentinelRef.current;
        sentinelRef.current = null;
        void prev.release().catch(() => {});
      }
    };
  }, [enabled]);
}
