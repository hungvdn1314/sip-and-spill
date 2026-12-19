import { MAX_CUSTOM_PROMPT_LENGTH } from '../../shared/constants';
import { formatNeverHaveIEverPrompt } from '../../shared/formatting';
import type { GameAction, NeverHaveIEverState, Player } from '../../shared/types';
import { validateBoundedText } from '../../shared/validation';
import { NEVER_HAVE_I_EVER_DECK, shuffleArray } from '../data/decks';
import type {
  ActionResult,
  GameEngineContext,
  PrivateGameState,
  RoomStateData
} from './index';

function drawNextNhiePrompt(
  privateState: PrivateGameState
): { id: string; text: string; isCustom: boolean } {
  const customPool = privateState.insideJokePool?.never_have_i_ever;
  if (customPool && customPool.length > 0) {
    const joke = customPool.shift()!;
    return {
      id: joke.id,
      text: joke.text,
      isCustom: true
    };
  }
  if (privateState.nhieDeckQueue.length === 0) {
    privateState.nhieDeckQueue = shuffleArray(NEVER_HAVE_I_EVER_DECK);
  }
  const next = privateState.nhieDeckQueue.pop() ?? NEVER_HAVE_I_EVER_DECK[0];
  return {
    id: next.id,
    text: next.text,
    isCustom: false
  };
}

export function initNeverHaveIEverState(
  room: RoomStateData,
  privateState: PrivateGameState
): NeverHaveIEverState {
  privateState.nhieDeckQueue = shuffleArray(NEVER_HAVE_I_EVER_DECK);
  const firstPlayer = room.players.find((p) => p.connected) ?? room.players[0];

  return {
    gameId: 'never_have_i_ever',
    round: 1,
    turnPlayerId: firstPlayer ? firstPlayer.id : '',
    currentPrompt: drawNextNhiePrompt(privateState),
    responsesByPlayerId: {}
  };
}

export function handleNeverHaveIEverAction(
  room: RoomStateData,
  state: NeverHaveIEverState,
  privateState: PrivateGameState,
  player: Player,
  action: Extract<GameAction, { gameId: 'never_have_i_ever' }>,
  ctx: GameEngineContext
): ActionResult {
  switch (action.type) {
    case 'respond': {
      if (action.choice !== 'drank' && action.choice !== 'safe') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Lựa chọn không hợp lệ.'
        };
      }

      const prev = state.responsesByPlayerId[player.id];
      if (prev === action.choice) {
        return { ok: true, changed: false };
      }

      state.responsesByPlayerId[player.id] = action.choice;

      if (action.choice === 'drank') {
        ctx.awardGameSips(
          player.id,
          1,
          'thú nhận đã từng ở Tôi Chưa Từng...'
        );
      } else if (prev === 'drank') {
        player.sips = Math.max(0, player.sips - 1);
      }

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

      const validated = validateBoundedText(
        action.text,
        MAX_CUSTOM_PROMPT_LENGTH,
        'Câu Tôi Chưa Từng'
      );
      if (!validated.ok) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: validated.error
        };
      }

      // Safely roll back any drank sips recorded on the replaced prompt
      for (const [pid, choice] of Object.entries(state.responsesByPlayerId)) {
        if (choice === 'drank') {
          const target = room.players.find((p) => p.id === pid);
          if (target) {
            target.sips = Math.max(0, target.sips - 1);
          }
        }
      }

      const formatted = formatNeverHaveIEverPrompt(validated.value);
      state.currentPrompt = {
        id: ctx.createId('nhie-custom'),
        text: formatted,
        isCustom: true
      };
      state.responsesByPlayerId = {};

      ctx.addFeed('game', `${player.nickname} đặt câu mới: "${formatted}"`, player);
      return { ok: true, changed: true };
    }

    case 'next_prompt': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt của bạn.'
        };
      }

      advanceNeverHaveIEverTurn(room, state, privateState, ctx);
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

export function advanceNeverHaveIEverTurn(
  room: RoomStateData,
  state: NeverHaveIEverState,
  privateState: PrivateGameState,
  ctx: GameEngineContext
): void {
  state.round += 1;
  state.turnPlayerId = ctx.getNextTurnPlayerId(room.players, state.turnPlayerId);
  state.currentPrompt = drawNextNhiePrompt(privateState);
  state.responsesByPlayerId = {};
  ctx.recordStat?.('round_played');
}
