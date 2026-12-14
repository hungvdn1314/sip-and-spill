import { type FormEvent, useEffect, useState } from 'react';
import { Beer, Dices, GlassWater, Info, MessageCircle, Send, X } from 'lucide-react';
import { MAX_SHOUT_LENGTH } from '../../../shared/constants';
import type { FeedItem } from '../../../shared/types';
import { validateBoundedText } from '../../../shared/validation';

interface PartyFeedDrawerProps {
  open: boolean;
  feed: FeedItem[];
  onClose: () => void;
  onShout: (message: string) => void;
}

function FeedTypeIcon({ type }: { type: FeedItem['type'] }) {
  switch (type) {
    case 'cheers':
      return <Beer size={14} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />;
    case 'game':
      return <Dices size={14} style={{ color: 'var(--champagne)' }} aria-hidden="true" />;
    case 'shout':
      return <MessageCircle size={14} style={{ color: 'var(--status-info)' }} aria-hidden="true" />;
    case 'sip':
      return <GlassWater size={14} style={{ color: 'var(--status-success-text)' }} aria-hidden="true" />;
    case 'system':
      return <Info size={14} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />;
  }
}

function feedTypeLabel(type: FeedItem['type']): string {
  switch (type) {
    case 'cheers':
      return 'Hô Zô';
    case 'game':
      return 'Trò chơi';
    case 'shout':
      return 'Nhắn bàn';
    case 'sip':
      return 'Nâng ly';
    case 'system':
      return 'Hệ thống';
  }
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

export function PartyFeedDrawer({
  open,
  feed,
  onClose,
  onShout
}: PartyFeedDrawerProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const check = validateBoundedText(text, MAX_SHOUT_LENGTH, 'Lời nhắn');
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError(null);
    onShout(check.value);
    setText('');
  };

  const orderedFeed = [...feed].reverse();

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="drawer-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="feed-drawer-title"
        data-testid="feed-drawer"
      >
        <div className="sheet-header">
          <h2 id="feed-drawer-title" className="sheet-title">
            <MessageCircle size={20} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
            <span>Nhắn Bàn & Diễn Biến</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Đóng bảng nhắn bàn"
            data-testid="close-feed-drawer-btn"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <form className="stack-sm" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="shout-input">
            Nhắn nhanh cho cả bàn
          </label>
          <div className="row-wrap" style={{ alignItems: 'stretch' }}>
            <input
              id="shout-input"
              className="input"
              style={{ flex: 1, minWidth: 0 }}
              type="text"
              placeholder="Nhắn nhanh cả bàn (vd: Lên mồi đi anh em!)..."
              maxLength={MAX_SHOUT_LENGTH}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError(null);
              }}
              data-testid="shout-input"
            />
            <button
              type="submit"
              className="btn btn-primary"
              aria-label="Gửi tin nhắn bàn"
              data-testid="shout-submit-btn"
            >
              <Send size={17} aria-hidden="true" />
              <span>Gửi</span>
            </button>
          </div>
          {error && (
            <p className="text-error" role="alert">
              {error}
            </p>
          )}
        </form>

        <div className="feed-list" aria-live="polite">
          {orderedFeed.length === 0 ? (
            <p className="text-muted" style={{ textAlign: 'center', padding: '20px 0' }}>
              Chưa có hoạt động nào. Hô 1-2-3 Zô để mở màn!
            </p>
          ) : (
            orderedFeed.map((item) => (
              <article
                key={item.id}
                className={`feed-item ${
                  item.type === 'cheers'
                    ? 'feed-item--cheers'
                    : item.type === 'shout'
                      ? 'feed-item--shout'
                      : ''
                }`}
              >
                <div className="feed-item-meta">
                  <span className="row-wrap" style={{ gap: 5 }}>
                    <FeedTypeIcon type={item.type} />
                    <span>{feedTypeLabel(item.type)}</span>
                    {item.playerNickname && <strong>· {item.playerNickname}</strong>}
                  </span>
                  <span className="font-mono">{formatTime(item.createdAt)}</span>
                </div>
                <p className="feed-item-text">{item.message}</p>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
