import { AlertCircle, Flame, Laugh, Sparkles } from 'lucide-react';
import type { ReactionEvent, ReactionKind } from '../../../shared/types';

interface ReactionOverlayProps {
  reactions: ReactionEvent[];
}

function ReactionIcon({ kind }: { kind: ReactionKind }) {
  switch (kind) {
    case 'busted':
      return <AlertCircle size={15} style={{ color: 'var(--status-danger-text)' }} aria-hidden="true" />;
    case 'spicy':
      return <Flame size={15} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />;
    case 'applause':
      return <Sparkles size={15} style={{ color: 'var(--champagne)' }} aria-hidden="true" />;
    case 'laugh':
      return <Laugh size={15} style={{ color: 'var(--status-success-text)' }} aria-hidden="true" />;
  }
}

export function ReactionOverlay({ reactions }: ReactionOverlayProps) {
  if (reactions.length === 0) return null;

  return (
    <div className="reaction-overlay" aria-live="polite" data-testid="reaction-overlay">
      {reactions.map((item) => (
        <div key={item.id} className="reaction-toast">
          <ReactionIcon kind={item.kind} />
          <span style={{ color: 'var(--champagne)' }}>{item.fromNickname}:</span>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
