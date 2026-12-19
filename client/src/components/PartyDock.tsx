import { Beer } from 'lucide-react';

interface PartyDockProps {
  cheersCooling: boolean;
  onCheers: () => void;
}

/**
 * Option 3: Corner Champagne Orb — single compact floating 1-2-3 Zô! trigger
 * freeing bottom viewport area for physical cards.
 */
export function PartyDock({ cheersCooling, onCheers }: PartyDockProps) {
  return (
    <button
      type="button"
      className="party-dock party-dock--orb"
      onClick={onCheers}
      disabled={cheersCooling}
      aria-label="1-2-3 Zô!"
      data-testid="cheers-btn"
    >
      <Beer size={19} aria-hidden="true" />
      <span>{cheersCooling ? 'Đã Zô!' : 'Zô!'}</span>
    </button>
  );
}
