import {
  Beer,
  Crown,
  Dices,
  Flame,
  Music,
  Settings,
  Sparkles,
  Star,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Zap
} from 'lucide-react';
import { AVATAR_OPTIONS } from '../../../shared/constants';
import type { AvatarId } from '../../../shared/types';
import type { WsStatus } from '../lib/wsClient';

export function AvatarIcon({
  avatarId,
  size = 18,
  large = false
}: {
  avatarId: AvatarId;
  size?: number;
  large?: boolean;
}) {
  const option = AVATAR_OPTIONS.find((item) => item.id === avatarId) ?? AVATAR_OPTIONS[4];
  const color = option.color;

  const renderGlyph = () => {
    switch (avatarId) {
      case 'crown':
        return <Crown size={size} color={color} aria-hidden="true" />;
      case 'flame':
        return <Flame size={size} color={color} aria-hidden="true" />;
      case 'sparkles':
        return <Sparkles size={size} color={color} aria-hidden="true" />;
      case 'music':
        return <Music size={size} color={color} aria-hidden="true" />;
      case 'beer':
        return <Beer size={size} color={color} aria-hidden="true" />;
      case 'dice':
        return <Dices size={size} color={color} aria-hidden="true" />;
      case 'star':
        return <Star size={size} color={color} aria-hidden="true" />;
      case 'zap':
        return <Zap size={size} color={color} aria-hidden="true" />;
    }
  };

  return (
    <span
      className={large ? 'avatar-badge avatar-badge--lg' : 'avatar-badge'}
      style={{ borderColor: `${color}55` }}
      aria-hidden="true"
    >
      {renderGlyph()}
    </span>
  );
}

interface TopBarProps {
  roomCode: string;
  playerCount: number;
  wsStatus: WsStatus;
  isHost: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenShare: () => void;
  onOpenPlayers: () => void;
  onOpenHostControls: () => void;
}

export function TopBar({
  roomCode,
  playerCount,
  wsStatus,
  isHost,
  soundEnabled,
  onToggleSound,
  onOpenShare,
  onOpenPlayers,
  onOpenHostControls
}: TopBarProps) {
  const isConnected = wsStatus === 'connected';

  return (
    <header className="topbar" role="banner">
      <button
        type="button"
        className="topbar-brand"
        onClick={onOpenShare}
        aria-label={`Mã bàn ${roomCode}, bấm để mời bạn`}
        data-testid="topbar-room-btn"
      >
        <Beer size={18} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
        <span className="topbar-code">{roomCode}</span>
        {isConnected ? (
          <Wifi size={15} style={{ color: 'var(--status-success-text)' }} aria-label="Đã kết nối" />
        ) : (
          <WifiOff size={15} style={{ color: 'var(--accent-text)' }} aria-label="Đang kết nối lại" />
        )}
      </button>

      <div className="topbar-actions">
        <button
          type="button"
          className="topbar-btn"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Tắt âm thanh & rung' : 'Bật âm thanh & rung'}
          data-testid="sound-toggle-btn"
        >
          {soundEnabled ? (
            <Volume2 size={17} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
          ) : (
            <VolumeX size={17} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          className="topbar-btn"
          onClick={onOpenPlayers}
          aria-label={`Thành viên trong bàn: ${playerCount}`}
          data-testid="players-btn"
        >
          <Users size={17} style={{ color: 'var(--champagne)' }} aria-hidden="true" />
          <span className="font-mono">{playerCount}</span>
        </button>

        <button
          type="button"
          className="topbar-btn"
          onClick={onOpenHostControls}
          aria-label={isHost ? 'Bảng điều khiển chủ bàn' : 'Tùy chọn bàn tiệc'}
          data-testid="host-controls-btn"
        >
          <Settings size={18} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
