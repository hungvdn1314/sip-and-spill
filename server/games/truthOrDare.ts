import { MAX_CUSTOM_PROMPT_LENGTH } from '../../shared/constants';
import { formatTruthOrDarePrompt } from '../../shared/formatting';
import type {
  GameAction,
  Player,
  TruthOrDarePrompt,
  TruthOrDareState
} from '../../shared/types';
import { validateBoundedText } from '../../shared/validation';
import { shuffleArray, TRUTH_OR_DARE_DECK } from '../data/decks';
import type {
  ActionResult,
  GameEngineContext,
  PrivateGameState,
  RoomStateData
} from './index';

export function initTruthOrDareState(
  room: RoomStateData,
  privateState: PrivateGameState,
  intensity: 'chill' | 'spicy' = 'chill'
): TruthOrDareState {
  privateState.todUsedIds = new Set<string>();
  const firstPlayer = room.players.find((p) => p.connected) ?? room.players[0];

  return {
    gameId: 'truth_or_dare',
    round: 1,
    turnPlayerId: firstPlayer ? firstPlayer.id : '',
    intensity,
    chosenMode: null,
    currentPrompt: null,
    lastOutcome: null
  };
}

function drawNextTruthOrDarePrompt(
  privateState: PrivateGameState,
  mode: 'truth' | 'dare',
  intensity: 'chill' | 'spicy'
): TruthOrDarePrompt {
  const customPool = privateState.insideJokePool?.truth_or_dare;
  if (customPool && customPool.length > 0) {
    const matchIdx = customPool.findIndex((item) => item.type === mode);
    if (matchIdx >= 0) {
      const [joke] = customPool.splice(matchIdx, 1);
      return {
        id: joke.id,
        type: mode,
        intensity,
        text: joke.text,
        penaltySips: intensity === 'spicy' ? 2 : 1,
        isCustom: true
      };
    }
  }
  const pool = TRUTH_OR_DARE_DECK.filter(
    (item) => item.type === mode && item.intensity === intensity
  );
  let available = pool.filter((item) => !privateState.todUsedIds.has(item.id));
  if (available.length === 0) {
    for (const item of pool) {
      privateState.todUsedIds.delete(item.id);
    }
    available = pool;
  }

  const shuffled = shuffleArray(available);
  const chosen = shuffled[0];
  privateState.todUsedIds.add(chosen.id);
  return { ...chosen };
}

export function handleTruthOrDareAction(
  room: RoomStateData,
  state: TruthOrDareState,
  privateState: PrivateGameState,
  player: Player,
  action: Extract<GameAction, { gameId: 'truth_or_dare' }>,
  ctx: GameEngineContext
): ActionResult {
  switch (action.type) {
    case 'set_intensity': {
      if (!player.isHost) {
        return {
          ok: false,
          code: 'UNAUTHORIZED',
          message: 'Chỉ chủ phòng mới có thể đổi mức độ chơi.'
        };
      }
      if (action.intensity !== 'chill' && action.intensity !== 'spicy') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Cấp độ không hợp lệ.'
        };
      }
      if (state.intensity === action.intensity) {
        return { ok: true, changed: false };
      }
      state.intensity = action.intensity;
      const label = action.intensity === 'chill' ? 'Khởi Động' : 'Tới Bến';
      ctx.addFeed('game', `Chủ phòng chuyển Thật Hay Thách sang chế độ ${label}.`, player);
      return { ok: true, changed: true };
    }

    case 'choose_mode': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt của bạn.'
        };
      }
      if (
        action.mode !== 'truth' &&
        action.mode !== 'dare' &&
        action.mode !== 'random'
      ) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Chế độ chọn câu hỏi không hợp lệ.'
        };
      }
      if (state.currentPrompt !== null) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hãy hoàn thành câu hỏi hiện tại trước.'
        };
      }

      const resolvedMode: 'truth' | 'dare' =
        action.mode === 'random'
          ? Math.random() < 0.5
            ? 'truth'
            : 'dare'
          : action.mode;

      const prompt = drawNextTruthOrDarePrompt(
        privateState,
        resolvedMode,
        state.intensity
      );

      state.chosenMode = resolvedMode;
      state.currentPrompt = prompt;

      const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId);
      const actorName = turnPlayer ? turnPlayer.nickname : player.nickname;
      const modeLabel = resolvedMode === 'truth' ? 'Nói Thật' : 'Thử Thách';
      ctx.addFeed('game', `${actorName} chọn ${modeLabel}!`, player);

      return { ok: true, changed: true };
    }

    case 'reroll_prompt': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt của bạn.'
        };
      }
      if (state.currentPrompt === null || state.chosenMode === null) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Chưa có câu hỏi để đổi.'
        };
      }

      const prompt = drawNextTruthOrDarePrompt(
        privateState,
        state.chosenMode,
        state.intensity
      );
      state.currentPrompt = prompt;

      const modeLabel = state.chosenMode === 'truth' ? 'Nói Thật' : 'Thử Thách';
      ctx.addFeed('game', `${player.nickname} đổi sang câu ${modeLabel} khác.`, player);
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
      if (state.currentPrompt === null || state.chosenMode === null) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hãy chọn Thật hoặc Thách trước khi đặt kèo riêng.'
        };
      }

      const validated = validateBoundedText(
        action.text,
        MAX_CUSTOM_PROMPT_LENGTH,
        'Kèo tự đặt'
      );
      if (!validated.ok) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: validated.error
        };
      }

      const formatted = formatTruthOrDarePrompt(validated.value, state.chosenMode);
      state.currentPrompt = {
        id: ctx.createId('tod-custom'),
        type: state.chosenMode,
        intensity: state.intensity,
        text: formatted,
        penaltySips: 2,
        isCustom: true
      };

      const modeLabel = state.chosenMode === 'truth' ? 'Nói Thật' : 'Thử Thách';
      ctx.addFeed(
        'game',
        `${player.nickname} đặt kèo riêng (${modeLabel}): "${formatted}"`,
        player
      );
      return { ok: true, changed: true };
    }

    case 'resolve': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt của bạn.'
        };
      }
      if (
        action.outcome !== 'completed' &&
        action.outcome !== 'drank_penalty'
      ) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Kết quả lượt chơi không hợp lệ.'
        };
      }
      if (state.currentPrompt === null) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Chưa có câu hỏi để chốt lượt.'
        };
      }

      const turnPlayer = room.players.find((p) => p.id === state.turnPlayerId);
      const actorName = turnPlayer ? turnPlayer.nickname : player.nickname;

      if (action.outcome === 'drank_penalty') {
        const targetId = turnPlayer ? turnPlayer.id : player.id;
        ctx.awardGameSips(
          targetId,
          state.currentPrompt.penaltySips,
          'chọn uống phạt ở Thật Hay Thách'
        );
      } else {
        ctx.addFeed('game', `${actorName} đã hoàn thành thử thách!`, player);
      }

      state.lastOutcome = action.outcome;
      state.round += 1;
      state.turnPlayerId = ctx.getNextTurnPlayerId(room.players, state.turnPlayerId);
      state.chosenMode = null;
      state.currentPrompt = null;
      ctx.recordStat?.('round_played');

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

export function advanceTruthOrDareTurn(
  room: RoomStateData,
  state: TruthOrDareState,
  ctx: GameEngineContext
): void {
  state.round += 1;
  state.turnPlayerId = ctx.getNextTurnPlayerId(room.players, state.turnPlayerId);
  state.chosenMode = null;
  state.currentPrompt = null;
}
