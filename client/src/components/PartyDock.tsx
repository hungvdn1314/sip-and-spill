import { Beer, GlassWater, MessageCircle, Share2 } from 'lucide-react';

interface PartyDockProps {
  cheersCooling: boolean;
  unreadFeedCount: number;
  onCheers: () => void;
  onAddSip: () => void;
  onOpenFeed: () => void;
  onOpenShare: () => void;
}

export function PartyDock({
  cheersCooling,
  unreadFeedCount,
  onCheers,
  onAddSip,
  onOpenFeed,
  onOpenShare
}: PartyDockProps) {
  return (
    <nav className="party-dock" aria-label="Thanh tương tác bàn tiệc">
      <button
        type="button"
        className="dock-btn dock-btn--cheers"
        onClick={onCheers}
        disabled={cheersCooling}
        data-testid="cheers-btn"
      >
        <Beer size={18} aria-hidden="true" />
        <span>{cheersCooling ? 'Đã Zô!' : '1-2-3 Zô!'}</span>
      </button>

      <button
        type="button"
        className="dock-btn"
        onClick={onAddSip}
        data-testid="sip-btn"
      >
        <GlassWater size={18} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
        <span>+1 Ngụm</span>
      </button>

      <button
        type="button"
        className="dock-btn"
        onClick={onOpenFeed}
        data-testid="feed-btn"
      >
        <MessageCircle size={18} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
        <span>Nhắn Bàn</span>
        {unreadFeedCount > 0 && (
          <span className="dock-badge" aria-label={`${unreadFeedCount} tin mới`}>
            {unreadFeedCount > 9 ? '9+' : unreadFeedCount}
          </span>
        )}
      </button>

      <button
        type="button"
        className="dock-btn"
        onClick={onOpenShare}
        data-testid="share-btn"
      >
        <Share2 size={18} style={{ color: 'var(--status-success-text)' }} aria-hidden="true" />
        <span>Mời Bạn</span>
      </button>
    </nav>
  );
}
