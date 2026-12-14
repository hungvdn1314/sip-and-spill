import { Beer } from 'lucide-react';
import type { CheersEvent } from '../../../shared/types';

interface CheersOverlayProps {
  cheers: CheersEvent | null;
}

export function CheersOverlay({ cheers }: CheersOverlayProps) {
  if (!cheers) return null;

  return (
    <div
      className="cheers-overlay"
      aria-live="polite"
      aria-atomic="true"
      data-testid="cheers-overlay"
    >
      <div key={cheers.id} className="cheers-banner">
        <Beer size={22} aria-hidden="true" />
        <span>{cheers.label}</span>
      </div>
    </div>
  );
}
