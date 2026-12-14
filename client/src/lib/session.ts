import type { AvatarId } from '../../../shared/types';
import { isValidAvatarId, isValidRoomCode, normalizeRoomCode } from '../../../shared/validation';

export interface SavedSession {
  roomCode: string;
  playerId: string;
  sessionToken: string;
  nickname: string;
  avatarId: AvatarId;
}

export interface SavedProfile {
  nickname: string;
  avatarId: AvatarId;
}

const SESSION_PREFIX = 'sip-and-spill:session:';
const LAST_ROOM_KEY = 'sip-and-spill:last-room';
const PROFILE_KEY = 'sip-and-spill:profile';

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSession(roomCode: string): SavedSession | null {
  const storage = getStorage();
  if (!storage) return null;
  const code = normalizeRoomCode(roomCode);
  if (!code) return null;
  try {
    const raw = storage.getItem(`${SESSION_PREFIX}${code}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      typeof parsed.playerId === 'string' &&
      typeof parsed.sessionToken === 'string' &&
      typeof parsed.nickname === 'string' &&
      isValidAvatarId(parsed.avatarId)
    ) {
      return {
        roomCode: normalizeRoomCode(parsed.roomCode),
        playerId: parsed.playerId,
        sessionToken: parsed.sessionToken,
        nickname: parsed.nickname,
        avatarId: parsed.avatarId
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: SavedSession): void {
  const storage = getStorage();
  if (!storage) return;
  const code = normalizeRoomCode(session.roomCode);
  try {
    storage.setItem(
      `${SESSION_PREFIX}${code}`,
      JSON.stringify({
        ...session,
        roomCode: code
      })
    );
    storage.setItem(LAST_ROOM_KEY, code);
    saveProfile({ nickname: session.nickname, avatarId: session.avatarId });
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSession(roomCode: string): void {
  const storage = getStorage();
  if (!storage) return;
  const code = normalizeRoomCode(roomCode);
  try {
    storage.removeItem(`${SESSION_PREFIX}${code}`);
    const last = storage.getItem(LAST_ROOM_KEY);
    if (last && normalizeRoomCode(last) === code) {
      storage.removeItem(LAST_ROOM_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getLastSession(): SavedSession | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const lastCode = storage.getItem(LAST_ROOM_KEY);
    if (!lastCode) return null;
    return loadSession(lastCode);
  } catch {
    return null;
  }
}

export function loadProfile(): SavedProfile {
  const storage = getStorage();
  if (!storage) {
    return { nickname: '', avatarId: 'beer' };
  }
  try {
    const raw = storage.getItem(PROFILE_KEY);
    if (!raw) return { nickname: '', avatarId: 'beer' };
    const parsed = JSON.parse(raw) as Partial<SavedProfile>;
    return {
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
      avatarId: isValidAvatarId(parsed.avatarId) ? parsed.avatarId : 'beer'
    };
  } catch {
    return { nickname: '', avatarId: 'beer' };
  }
}

export function saveProfile(profile: SavedProfile): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function extractRoomCodeFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const pathMatch = window.location.pathname.match(/^\/room\/([^/]+)/i);
  if (pathMatch && pathMatch[1]) {
    const normalized = normalizeRoomCode(decodeURIComponent(pathMatch[1]));
    if (normalized) return normalized;
  }
  const params = new URLSearchParams(window.location.search);
  const queryRoom = params.get('room');
  if (queryRoom) {
    const normalized = normalizeRoomCode(queryRoom);
    if (normalized) return normalized;
  }
  return null;
}

export function updateBrowserRoomUrl(roomCode: string | null): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  if (roomCode && isValidRoomCode(normalizeRoomCode(roomCode))) {
    const code = normalizeRoomCode(roomCode);
    const target = `/room/${code}`;
    if (window.location.pathname !== target || window.location.search) {
      window.history.replaceState(null, '', target);
    }
  } else if (window.location.pathname !== '/' || window.location.search) {
    window.history.replaceState(null, '', '/');
  }
}
