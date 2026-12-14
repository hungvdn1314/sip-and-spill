import { type FormEvent } from 'react';
import {
  ArrowRight,
  Beer,
  Dices,
  Eye,
  Flame,
  LogIn,
  Moon,
  RefreshCw,
  Sparkles,
  Users
} from 'lucide-react';
import {
  AVATAR_OPTIONS,
  GAME_CATALOG,
  MAX_NICKNAME_LENGTH
} from '../../../shared/constants';
import type { AvatarId, GameId } from '../../../shared/types';
import { validateNickname } from '../../../shared/validation';
import type { SavedSession } from '../lib/session';
import { AvatarIcon } from './TopBar';

interface LandingViewProps {
  nickname: string;
  avatarId: AvatarId;
  creating: boolean;
  error: string | null;
  savedSession: SavedSession | null;
  isJoinModalOpen: boolean;
  onNicknameChange: (value: string) => void;
  onAvatarChange: (value: AvatarId) => void;
  onCreateRoom: () => void;
  onOpenJoinModal: () => void;
  onResumeSession: (session: SavedSession) => void;
  onDismissSession: (roomCode: string) => void;
}

function GamePreviewIcon({ gameId }: { gameId: GameId }) {
  switch (gameId) {
    case 'kings_cup':
      return <Dices size={18} color="#F59E0B" aria-hidden="true" />;
    case 'truth_or_dare':
      return <Flame size={18} color="#EF4444" aria-hidden="true" />;
    case 'most_likely':
      return <Users size={18} color="#38BDF8" aria-hidden="true" />;
    case 'never_have_i_ever':
      return <Sparkles size={18} color="#22C55E" aria-hidden="true" />;
    case 'undercover_spy':
      return <Eye size={18} color="#F97316" aria-hidden="true" />;
    case 'deep_talk':
      return <Moon size={18} color="#A78BFA" aria-hidden="true" />;
  }
}

export function LandingView({
  nickname,
  avatarId,
  creating,
  error,
  savedSession,
  isJoinModalOpen,
  onNicknameChange,
  onAvatarChange,
  onCreateRoom,
  onOpenJoinModal,
  onResumeSession,
  onDismissSession
}: LandingViewProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onCreateRoom();
  };

  const validation = validateNickname(nickname);
  const canSubmit = validation.ok && !creating;

  return (
    <div className="stack-md">
      <section className="landing-hero">
        <span className="brand-mark">
          <Beer size={16} aria-hidden="true" />
          <span>Sip &amp; Spill · Hội Bạn</span>
        </span>
        <h1 className="landing-title">Sip &amp; Spill</h1>
        <p className="landing-subtitle">
          Thay bộ bài giấy, vừa chơi vừa tâm sự và hô 1-2-3 Zô cùng cả bàn theo thời gian thực.
          Không đồng hồ đếm ngược — chơi theo nhịp cuộc vui.
        </p>
      </section>

      {savedSession && (
        <section className="card-elevated stack-sm" aria-label="Phiên chơi trước đó">
          <div className="row-between">
            <div className="stack-sm" style={{ gap: 2 }}>
              <span className="field-label">Bạn vừa ở bàn</span>
              <strong className="font-mono" style={{ color: 'var(--accent-primary)', fontSize: 18 }}>
                {savedSession.roomCode}
              </strong>
              <span className="text-secondary" style={{ fontSize: 13 }}>
                Tên: {savedSession.nickname}
              </span>
            </div>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onResumeSession(savedSession)}
                data-testid="resume-session-btn"
              >
                <RefreshCw size={16} aria-hidden="true" />
                <span>Vào Lại</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onDismissSession(savedSession.roomCode)}
              >
                Bỏ qua
              </button>
            </div>
          </div>
        </section>
      )}

      <form className="card stack-md" onSubmit={handleSubmit}>
        <div className="field-group">
          <label className="field-label" htmlFor="landing-nickname">
            Tên gọi tại bàn (tối đa {MAX_NICKNAME_LENGTH} ký tự)
          </label>
          <input
            id="landing-nickname"
            className="input"
            type="text"
            placeholder="Ví dụ: Minh Béo, Vy Xinh..."
            maxLength={MAX_NICKNAME_LENGTH}
            value={nickname}
            onChange={(e) => onNicknameChange(e.target.value)}
            autoComplete="nickname"
            data-testid={isJoinModalOpen ? undefined : 'nickname-input'}
          />
        </div>

        <div className="field-group">
          <span className="field-label">Chọn biểu tượng của bạn</span>
          <div className="avatar-grid" role="radiogroup" aria-label="Chọn biểu tượng">
            {AVATAR_OPTIONS.map((item) => {
              const selected = item.id === avatarId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`avatar-option ${selected ? 'avatar-option--selected' : ''}`}
                  onClick={() => onAvatarChange(item.id)}
                >
                  <AvatarIcon avatarId={item.id} size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="text-error" role="alert">
            {error}
          </p>
        )}

        <div className="stack-sm">
          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={!canSubmit}
            data-testid="create-room-btn"
          >
            <span>{creating ? 'Đang mở bàn...' : 'Tạo Bàn Tiệc'}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={onOpenJoinModal}
            data-testid="join-room-btn"
          >
            <LogIn size={18} aria-hidden="true" />
            <span>Vào Bàn Bằng Mã</span>
          </button>
        </div>
      </form>

      <section className="card stack-sm" aria-label="Danh sách trò chơi trên bàn">
        <h2 style={{ fontSize: 16 }}>
          {GAME_CATALOG.length} Trò Chơi Sẵn Sàng Trên Bàn
        </h2>
        <div className="stack-sm">
          {GAME_CATALOG.map((game) => (
            <div
              key={game.id}
              className="card-elevated"
              style={{ padding: '10px 12px' }}
            >
              <div className="row-between">
                <div className="row-wrap" style={{ gap: 8 }}>
                  <GamePreviewIcon gameId={game.id} />
                  <strong style={{ fontSize: 14 }}>{game.title}</strong>
                </div>
                <span className="pill">{game.badge}</span>
              </div>
              <p className="text-secondary" style={{ fontSize: 13, marginTop: 4 }}>
                {game.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
