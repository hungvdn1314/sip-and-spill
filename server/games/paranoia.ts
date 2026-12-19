import { MAX_CUSTOM_PROMPT_LENGTH } from '../../shared/constants';
import { formatMostLikelyPrompt } from '../../shared/formatting';
import type { GameAction, ParanoiaState, Player } from '../../shared/types';
import { validateBoundedText } from '../../shared/validation';
import { PARANOIA_DECK, shuffleArray } from '../data/decks';
import type {
  ActionResult,
  GameEngineContext,
  PrivateGameState,
  RoomStateData
} from './index';

function drawNextParanoiaPrompt(privateState: PrivateGameState): {
  promptText: string;
  usedIds: Set<string>;
} {
  const usedIds = privateState.paranoiaSecret?.usedIds ?? new Set<string>();
  let available = PARANOIA_DECK.filter((item) => !usedIds.has(item.id));
  if (available.length === 0) {
    usedIds.clear();
    available = [...PARANOIA_DECK];
  }
  const chosen = shuffleArray(available)[0] ?? PARANOIA_DECK[0];
  usedIds.add(chosen.id);
  return {
    promptText: chosen.text,
    usedIds
  };
}

export function initParanoiaState(
  room: RoomStateData,
  privateState: PrivateGameState
): ParanoiaState {
  const { promptText, usedIds } = drawNextParanoiaPrompt(privateState);
  privateState.paranoiaSecret = {
    promptText,
    usedIds
  };

  const firstPlayer = room.players.find((p) => p.connected) ?? room.players[0];
  return {
    gameId: 'paranoia',
    round: 1,
    turnPlayerId: firstPlayer ? firstPlayer.id : '',
    stage: 'picking',
    targetPlayerId: null,
    targetNickname: null,
    secretPromptForAsker: null,
    revealedPrompt: null,
    outcome: null
  };
}

export function projectParanoiaStateForViewer(
  state: ParanoiaState,
  privateState: PrivateGameState,
  viewerPlayerId?: string
): ParanoiaState {
  const cloned = structuredClone(state);
  const secret = privateState.paranoiaSecret;

  cloned.secretPromptForAsker =
    state.stage === 'picking' &&
    Boolean(viewerPlayerId) &&
    viewerPlayerId === state.turnPlayerId &&
    secret
      ? secret.promptText
      : null;

  cloned.revealedPrompt =
    state.stage === 'resolved' && state.outcome === 'revealed'
      ? state.revealedPrompt
      : null;

  return cloned;
}

export function handleParanoiaAction(
  room: RoomStateData,
  state: ParanoiaState,
  privateState: PrivateGameState,
  player: Player,
  action: Extract<GameAction, { gameId: 'paranoia' }>,
  ctx: GameEngineContext
): ActionResult {
  if (!privateState.paranoiaSecret) {
    const drawn = drawNextParanoiaPrompt(privateState);
    privateState.paranoiaSecret = drawn;
  }

  switch (action.type) {
    case 'reroll_prompt': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt của bạn.'
        };
      }
      if (state.stage !== 'picking') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Chỉ có thể đổi câu hỏi trước khi chọn người.'
        };
      }

      const drawn = drawNextParanoiaPrompt(privateState);
      privateState.paranoiaSecret = drawn;
      return { ok: true, changed: true };
    }

    case 'set_custom_prompt': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt của bạn.'
        };
      }
      if (state.stage !== 'picking') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Chỉ có thể đặt câu hỏi riêng trước khi chọn người.'
        };
      }

      const validated = validateBoundedText(
        action.text,
        MAX_CUSTOM_PROMPT_LENGTH,
        'Câu hỏi bí mật'
      );
      if (!validated.ok) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: validated.error
        };
      }

      privateState.paranoiaSecret.promptText = formatMostLikelyPrompt(validated.value);
      return { ok: true, changed: true };
    }

    case 'pick_target': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt của bạn.'
        };
      }
      if (state.stage !== 'picking') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Đã chọn mục tiêu cho vòng này rồi.'
        };
      }

      const target = room.players.find((p) => p.id === action.targetPlayerId);
      if (!target) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Không tìm thấy người chơi được chọn.'
        };
      }
      if (room.players.length > 1 && target.id === state.turnPlayerId) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hãy chọn một người bạn khác trên bàn!'
        };
      }

      state.targetPlayerId = target.id;
      state.targetNickname = target.nickname;
      state.stage = 'dilemma';
      state.outcome = null;
      state.revealedPrompt = null;

      const asker = room.players.find((p) => p.id === state.turnPlayerId);
      ctx.addFeed(
        'game',
        `${asker?.nickname ?? player.nickname} vừa chỉ đích danh ${target.nickname} trong Thì Thầm Tò Mò!`,
        player
      );
      return { ok: true, changed: true };
    }

    case 'resolve_dilemma': {
      if (state.stage !== 'dilemma') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hiện không ở bước chọn lật câu hỏi.'
        };
      }
      if (player.id !== state.targetPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'UNAUTHORIZED',
          message: 'Chỉ người bị réo tên (hoặc chủ bàn) mới được quyết định!'
        };
      }
      if (action.choice !== 'accept_mystery' && action.choice !== 'drink_to_reveal') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Lựa chọn không hợp lệ.'
        };
      }

      const targetPlayer = room.players.find((p) => p.id === state.targetPlayerId);
      const targetName = targetPlayer?.nickname ?? state.targetNickname ?? player.nickname;

      state.stage = 'resolved';
      if (action.choice === 'drink_to_reveal') {
        state.outcome = 'revealed';
        state.revealedPrompt = privateState.paranoiaSecret.promptText;
        ctx.awardGameSips(
          targetPlayer?.id ?? player.id,
          1,
          'uống để lật câu hỏi Thì Thầm Tò Mò'
        );
      } else {
        state.outcome = 'kept_secret';
        state.revealedPrompt = null;
        ctx.addFeed(
          'game',
          `${targetName} chọn nhịn tò mò — câu hỏi mãi mãi là bí mật!`,
          player
        );
      }
      ctx.recordStat?.('round_played');
      return { ok: true, changed: true };
    }

    case 'next_turn': {
      if (
        player.id !== state.turnPlayerId &&
        player.id !== state.targetPlayerId &&
        !player.isHost
      ) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt chuyển câu tiếp theo.'
        };
      }
      if (state.stage !== 'resolved') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hãy chốt xong lựa chọn lật hay giữ bí mật trước đã.'
        };
      }

      advanceParanoiaTurn(room, state, privateState, ctx);
      return { ok: true, changed: true };
    }

    default: {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Hành động trò chơi không hợp lệ.'
      };
    }
  }
}

export function advanceParanoiaTurn(
  room: RoomStateData,
  state: ParanoiaState,
  privateState: PrivateGameState,
  ctx: GameEngineContext
): void {
  const drawn = drawNextParanoiaPrompt(privateState);
  privateState.paranoiaSecret = drawn;

  const targetCandidate = state.targetPlayerId
    ? room.players.find((p) => p.id === state.targetPlayerId && p.connected)
    : undefined;

  state.round += 1;
  state.turnPlayerId = targetCandidate
    ? targetCandidate.id
    : ctx.getNextTurnPlayerId(room.players, state.turnPlayerId);
  state.stage = 'picking';
  state.targetPlayerId = null;
  state.targetNickname = null;
  state.secretPromptForAsker = null;
  state.revealedPrompt = null;
  state.outcome = null;
}
