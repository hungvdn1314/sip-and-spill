import type { CardSuit } from '../../../shared/types';

interface PlayingCardSuitIconProps {
  suit: CardSuit;
  size?: number;
  className?: string;
}

/**
 * Crisp classic Bicycle-style SVG suit silhouettes (Spade, Heart, Diamond, Club).
 * Renders via `fill="currentColor"` so crimson/ink colors match physical cards.
 */
export function PlayingCardSuitIcon({
  suit,
  size = 20,
  className
}: PlayingCardSuitIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {suit === 'S' && (
        <path
          d="M12 1.8C9.8 5.2 4 9.1 4 13.7a4.35 4.35 0 0 0 4.35 4.35c1.18 0 2.25-.47 3.03-1.24-.22 1.68-.94 3.24-2.18 4.49-.26.27-.07.7.3.7h5c.37 0 .56-.43.3-.7-1.24-1.25-1.96-2.81-2.18-4.49a4.33 4.33 0 0 0 3.03 1.24A4.35 4.35 0 0 0 20 13.7C20 9.1 14.2 5.2 12 1.8Z"
          fill="currentColor"
        />
      )}
      {suit === 'H' && (
        <path
          d="M12 21.35 10.55 20.03C5.4 15.36 2 12.27 2 8.5 2 5.41 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.41 22 8.5c0 3.77-3.4 6.86-8.55 11.54L12 21.35Z"
          fill="currentColor"
        />
      )}
      {suit === 'D' && (
        <path
          d="M12 1.8C13.75 5.45 16.55 9.1 20.2 12c-3.65 2.9-6.45 6.55-8.2 10.2C10.25 18.55 7.45 14.9 3.8 12 7.45 9.1 10.25 5.45 12 1.8Z"
          fill="currentColor"
        />
      )}
      {suit === 'C' && (
        <path
          d="M12 2.2a3.85 3.85 0 0 0-3.85 3.85c0 1.24.59 2.34 1.5 3.04a3.95 3.95 0 0 0-5.85 3.46A3.95 3.95 0 0 0 7.75 16.5c1.38 0 2.6-.71 3.31-1.79-.2 1.98-.88 3.9-2.06 5.59-.21.3.01.7.38.7h5.24c.37 0 .59-.4.38-.7-1.18-1.69-1.86-3.61-2.06-5.59a3.94 3.94 0 0 0 3.31 1.79 3.95 3.95 0 0 0 3.95-3.95 3.95 3.95 0 0 0-5.85-3.46 3.84 3.84 0 0 0 1.5-3.04A3.85 3.85 0 0 0 12 2.2Z"
          fill="currentColor"
        />
      )}
    </svg>
  );
}

/**
 * Tactile 3-card fan centerpiece used on the Landing hero to evoke a real
 * cocktail-lounge card table. Purely decorative (`aria-hidden="true"`).
 */
export function HeroCardFan() {
  return (
    <div className="hero-card-fan" aria-hidden="true">
      <div className="fan-card fan-card--left">
        <div className="fan-card-corner" style={{ color: 'var(--card-ink)' }}>
          <span>A</span>
          <PlayingCardSuitIcon suit="S" size={14} />
        </div>
        <div className="fan-card-center" style={{ color: 'var(--card-ink)' }}>
          <PlayingCardSuitIcon suit="S" size={28} />
        </div>
      </div>

      <div className="fan-card fan-card--center">
        <div className="fan-card-corner" style={{ color: 'var(--suit-crimson)' }}>
          <span>Q</span>
          <PlayingCardSuitIcon suit="H" size={14} />
        </div>
        <div className="fan-card-center" style={{ color: 'var(--suit-crimson)' }}>
          <PlayingCardSuitIcon suit="H" size={32} />
        </div>
      </div>

      <div className="fan-card fan-card--right">
        <div className="fan-card-corner" style={{ color: 'var(--suit-crimson)' }}>
          <span>K</span>
          <PlayingCardSuitIcon suit="D" size={14} />
        </div>
        <div className="fan-card-center" style={{ color: 'var(--suit-crimson)' }}>
          <PlayingCardSuitIcon suit="D" size={28} />
        </div>
      </div>
    </div>
  );
}
