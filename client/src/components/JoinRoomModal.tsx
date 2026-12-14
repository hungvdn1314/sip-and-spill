import { type FormEvent, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, X, XCircle } from 'lucide-react';
import {
  AVATAR_OPTIONS,
  MAX_NICKNAME_LENGTH,
  ROOM_CODE_LENGTH
} from '../../../shared/constants';
import type { AvatarId, GameId, RoomPhase } from '../../../shared/types';
import {
  isValidRoomCode,
  normalizeRoomCode,
  validateNickname
} from '../../../shared/validation';
import { AvatarIcon } from './TopBar';

interface RoomLookupResult {
  exists: boolean;
  code?: string;
  playerCount?: number;
  phase?: RoomPhase;
  activeGameId?: GameId | null;
}

interface JoinRoomModalProps {
  open: boolean;
  initialRoomCode: string;
  nickname: string;
  avatarId: AvatarId;
  joining: boolean;
  error: string | null;
  onNicknameChange: (value: string) => void;
  onAvatarChange: (value: AvatarId) => void;
  onClose: () => void;
  onSubmitJoin: (roomCode: string) => void;
}

export function JoinRoomModal({
  open,
  initialRoomCode,
  nickname,
  avatarId,
  joining,
  error,
  onNicknameChange,
  onAvatarChange,
  onClose,
  onSubmitJoin
}: JoinRoomModalProps) {
  const [roomCode, setRoomCode] = useState(() => normalizeRoomCode(initialRoomCode));
  const [lookupState, setLookupState] = useState<
    | { status: 'idle' }
    | { status: 'checking' }
    | { status: 'found'; info: RoomLookupResult }
    | { status: 'not_found' }
  >({ status: 'idle' });

  useEffect(() => {
    if (open && initialRoomCode) {
      setRoomCode(normalizeRoomCode(initialRoomCode));
    }
  }, [open, initialRoomCode]);

  useEffect(() => {
    if (!open) return;
    const normalized = normalizeRoomCode(roomCode);
    if (!isValidRoomCode(normalized)) {
      setLookupState({ status: 'idle' });
      return;
    }

    const controller = new AbortController();
    setLookupState({ status: 'checking' });

    fetch(`/api/rooms/${encodeURIComponent(normalized)}`, {
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) {
          setLookupState({ status: 'not_found' });
          return;
        }
        const data = (await res.json()) as RoomLookupResult;
        if (data.exists) {
          setLookupState({ status: 'found', info: data });
        } else {
          setLookupState({ status: 'not_found' });
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLookupState({ status: 'idle' });
      });

    return () => controller.abort();
  }, [open, roomCode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const normalizedCode = normalizeRoomCode(roomCode);
  const codeValid = isValidRoomCode(normalizedCode);
  const nickValidation = validateNickname(nickname);
  const canJoin =
    codeValid &&
    nickValidation.ok &&
    !joining &&
    lookupState.status !== 'not_found';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canJoin) return;
    onSubmitJoin(normalizedCode);
  };

  return (
    <div
      className="drawer-backdrop drawer-backdrop--center"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-modal-title"
      >
        <div className="sheet-header">
          <h2 id="join-modal-title" className="sheet-title">
            Vào Bàn Tiệc
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Đóng hộp thoại vào bàn"
            data-testid="close-join-modal-btn"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <form className="stack-md" onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="join-room-code">
              Mã bàn (5 ký tự)
            </label>
            <input
              id="join-room-code"
              className="input input--code"
              type="text"
              placeholder="K7M9P"
              maxLength={ROOM_CODE_LENGTH}
              value={roomCode}
              onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              data-testid="room-code-input"
            />
            {lookupState.status === 'checking' && (
              <span className="row-wrap text-secondary" style={{ fontSize: 13 }}>
                <Loader2 size={14} aria-hidden="true" />
                <span>Đang kiểm tra bàn...</span>
              </span>
            )}
            {lookupState.status === 'found' && (
              <span className="row-wrap" style={{ fontSize: 13, color: '#86EFAC' }}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>
                  Tìm thấy bàn · {lookupState.info.playerCount ?? 0} người đang ở bàn
                </span>
              </span>
            )}
            {lookupState.status === 'not_found' && (
              <span className="row-wrap" style={{ fontSize: 13, color: '#FCA5A5' }}>
                <XCircle size={14} aria-hidden="true" />
                <span>Không tìm thấy bàn với mã {normalizedCode}</span>
              </span>
            )}
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="join-nickname">
              Tên hiển thị của bạn
            </label>
            <input
              id="join-nickname"
              className="input"
              type="text"
              placeholder="Nhập tên gọi tại bàn..."
              maxLength={MAX_NICKNAME_LENGTH}
              value={nickname}
              onChange={(e) => onNicknameChange(e.target.value)}
              autoComplete="nickname"
              data-testid="nickname-input"
            />
          </div>

          <div className="field-group">
            <span className="field-label">Biểu tượng</span>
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

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={!canJoin}
            data-testid="confirm-join-btn"
          >
            <span>{joining ? 'Đang vào bàn...' : 'Vào Bàn Ngay'}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  );
}
