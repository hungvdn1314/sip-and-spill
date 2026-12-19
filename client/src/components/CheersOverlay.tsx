import type { CSSProperties } from 'react';
import { Beer } from 'lucide-react';
import type { CheersEvent } from '../../../shared/types';

interface CheersOverlayProps {
  cheers: CheersEvent | null;
}

const SPARK_VECTORS: ReadonlyArray<[number, number]> = [
  [-56, -22],
  [-36, -38],
  [0, -44],
  [38, -36],
  [56, -18],
  [-46, 22],
  [48, 24],
  [-18, 32],
  [22, 30],
  [0, -28]
];

export function CheersOverlay({ cheers }: CheersOverlayProps) {
  if (!cheers) {
    return null;
  }

  return (
    <div
      className="cheers-overlay"
      role="status"
      aria-live="polite"
      data-testid="cheers-overlay"
    >
      <div key={cheers.id} className="cheers-card-a">
        {SPARK_VECTORS.map(([sx, sy], idx) => (
          <span
            key={idx}
            className="spark-dot"
            style={
              {
                '--sx': `${sx}px`,
                '--sy': `${sy}px`,
                left: '50%',
                top: '40%'
              } as CSSProperties
            }
            aria-hidden="true"
          />
        ))}
        <div className="cheers-glasses" aria-hidden="true">
          <span className="glass-left">
            <Beer size={22} />
          </span>
          <span className="glass-right" style={{ transform: 'scaleX(-1)' }}>
            <Beer size={22} />
          </span>
        </div>
        <strong className="font-display" style={{ fontSize: 15, color: 'var(--champagne)' }}>
          {cheers.label}
        </strong>
      </div>
    </div>
  );
}
