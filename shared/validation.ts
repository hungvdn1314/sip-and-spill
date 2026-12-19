import {
  AVATAR_OPTIONS,
  GAME_CATALOG,
  MAX_NICKNAME_LENGTH,
  MOOD_OPTIONS,
  REACTION_OPTIONS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH
} from './constants';
import type { AvatarId, GameId, InsideJokeTargetGame, MoodId, ReactionKind } from './types';

const ROOM_CODE_CHAR_SET = new Set(ROOM_CODE_ALPHABET.split(''));
const AVATAR_ID_SET = new Set<string>(AVATAR_OPTIONS.map((item) => item.id));
const MOOD_ID_SET = new Set<string>(MOOD_OPTIONS.map((item) => item.id));
const GAME_ID_SET = new Set<string>(GAME_CATALOG.map((item) => item.id));
const REACTION_ID_SET = new Set<string>(REACTION_OPTIONS.map((item) => item.id));
const INSIDE_JOKE_TARGET_SET = new Set<string>([
  'most_likely',
  'truth_or_dare',
  'never_have_i_ever'
]);

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidRoomCode(code: string): boolean {
  if (typeof code !== 'string' || code.length !== ROOM_CODE_LENGTH) {
    return false;
  }
  for (let i = 0; i < code.length; i += 1) {
    if (!ROOM_CODE_CHAR_SET.has(code[i])) {
      return false;
    }
  }
  return true;
}

export function sanitizeText(raw: string, maxLength: number): string {
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (maxLength <= 0) {
    return '';
  }
  if (collapsed.length <= maxLength) {
    return collapsed;
  }
  return collapsed.slice(0, maxLength).trim();
}

export function validateNickname(
  raw: unknown
): { ok: true; value: string } | { ok: false; error: string } {
  return validateBoundedText(raw, MAX_NICKNAME_LENGTH, 'Tên hiển thị');
}

export function validateBoundedText(
  raw: unknown,
  maxLength: number,
  fieldLabel = 'Nội dung'
): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: `${fieldLabel} phải là chuỗi ký tự hợp lệ.` };
  }
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length === 0) {
    return { ok: false, error: `${fieldLabel} không được để trống.` };
  }
  if (cleaned.length > maxLength) {
    return { ok: false, error: `${fieldLabel} tối đa ${maxLength} ký tự.` };
  }
  return { ok: true, value: cleaned };
}

export function isValidAvatarId(val: unknown): val is AvatarId {
  return typeof val === 'string' && AVATAR_ID_SET.has(val);
}

export function isValidMoodId(val: unknown): val is MoodId | null {
  if (val === null) {
    return true;
  }
  return typeof val === 'string' && MOOD_ID_SET.has(val);
}

export function isValidGameId(val: unknown): val is GameId {
  return typeof val === 'string' && GAME_ID_SET.has(val);
}

export function isValidReactionKind(val: unknown): val is ReactionKind {
  return typeof val === 'string' && REACTION_ID_SET.has(val);
}

export function isValidInsideJokeTarget(val: unknown): val is InsideJokeTargetGame {
  return typeof val === 'string' && INSIDE_JOKE_TARGET_SET.has(val);
}
