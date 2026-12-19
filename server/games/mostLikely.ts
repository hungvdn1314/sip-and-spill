import { MAX_CUSTOM_PROMPT_LENGTH } from '../../shared/constants';
import { formatMostLikelyPrompt } from '../../shared/formatting';
import type { GameAction, MostLikelyState, Player } from '../../shared/types';
import { validateBoundedText } from '../../shared/validation';
import { MOST_LIKELY_DECK, shuffleArray } from '../data/decks';
import type {
  ActionResult,
  GameEngineContext,
  PrivateGameState,
  RoomStateData
} from './index';

function drawNextMostLikelyPrompt(
  privateState: PrivateGameState
): { id: string; text: string; isCustom: boolean } {
  const customPool = privateState.insideJokePool?.most_likely;
  if (customPool && customPool.length > 0) {
    const joke = customPool.shift()!;
    return {
      id: joke.id,
      text: joke.text,
      isCustom: true
    };
  }
  if (privateState.mlDeckQueue.length === 0) {
    privateState.mlDeckQueue = shuffleArray(MOST_LIKELY_DECK);
  }
  const next = privateState.mlDeckQueue.pop() ?? MOST_LIKELY_DECK[0];
  return {
    id: next.id,
    text: next.text,
    isCustom: false
  };
}

export function initMostLikelyState(
  room: RoomStateData,
  privateState: PrivateGameState
): MostLikelyState {
  privateState.mlDeckQueue = shuffleArray(MOST_LIKELY_DECK);
  privateState.mlVotes = {};
  const firstPlayer = room.players.find((p) => p.connected) ?? room.players[0];

  return {
    gameId: 'most_likely',
    round: 1,
    turnPlayerId: firstPlayer ? firstPlayer.id : '',
    currentPrompt: drawNextMostLikelyPrompt(privateState),
    votedPlayerIds: [],
    revealedVotes: null,
    revealed: false,
    winnerIds: []
  };
}

export function handleMostLikelyAction(
  room: RoomStateData,
  state: MostLikelyState,
  privateState: PrivateGameState,
  player: Player,
  action: Extract<GameAction, { gameId: 'most_likely' }>,
  ctx: GameEngineContext
): ActionResult {
  switch (action.type) {
    case 'set_custom_prompt': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt của bạn.'
        };
      }
      if (state.revealed) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Đã lật phiếu rồi, hãy chuyển sang câu tiếp theo.'
        };
      }

      const validated = validateBoundedText(
        action.text,
        MAX_CUSTOM_PROMPT_LENGTH,
        'Câu hỏi tự đặt'
      );
      if (!validated.ok) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: validated.error
        };
      }

      const formattedText = formatMostLikelyPrompt(validated.value);
      state.currentPrompt = {
        id: ctx.createId('ml-custom'),
        text: formattedText,
        isCustom: true
      };
      privateState.mlVotes = {};
      state.votedPlayerIds = [];

      ctx.addFeed(
        'game',
        `${player.nickname} đặt câu hỏi mới: "${formattedText}"`,
        player
      );

      return { ok: true, changed: true };
    }

    case 'cast_vote': {
      if (state.revealed) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Phiếu đã được lật, không thể đổi lựa chọn.'
        };
      }

      const target = room.players.find((p) => p.id === action.targetPlayerId);
      if (!target) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Người chơi được bình chọn không có trong phòng.'
        };
      }

      privateState.mlVotes[player.id] = target.id;
      state.votedPlayerIds = Object.keys(privateState.mlVotes);

      return { ok: true, changed: true };
    }

    case 'reveal_votes': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chưa tới lượt của bạn.'
        };
      }
      if (state.revealed) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Kết quả bình chọn đã được lật rồi.'
        };
      }

      const counts = new Map<string, number>();
      const validPlayerIds = new Set(room.players.map((p) => p.id));
      const cleanVotes: Record<string, string> = {};

      for (const [voterId, targetId] of Object.entries(privateState.mlVotes)) {
        if (validPlayerIds.has(voterId) && validPlayerIds.has(targetId)) {
          cleanVotes[voterId] = targetId;
          counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
        }
      }

      let maxVotes = 0;
      for (const count of counts.values()) {
        if (count > maxVotes) {
          maxVotes = count;
        }
      }

      const winnerIds: string[] = [];
      if (maxVotes > 0) {
        for (const p of room.players) {
          if ((counts.get(p.id) ?? 0) === maxVotes) {
            winnerIds.push(p.id);
          }
        }
      }

      state.revealed = true;
      state.revealedVotes = cleanVotes;
      state.winnerIds = winnerIds;

      if (winnerIds.length === 0) {
        ctx.addFeed(
          'game',
          'Chưa có phiếu bầu nào được gửi trong vòng này.',
          player
        );
      } else {
        for (const winnerId of winnerIds) {
          ctx.awardGameSips(
            winnerId,
            1,
            'được bình chọn nhiều nhất ở Ai Là Người...?'
          );
          ctx.recordStat?.('most_likely_target', winnerId);
        }
      }
      ctx.recordStat?.('round_played');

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
      if (!state.revealed) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hãy lật phiếu bình chọn trước khi sang câu mới.'
        };
      }

      advanceMostLikelyTurn(room, state, privateState, ctx);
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

export function advanceMostLikelyTurn(
  room: RoomStateData,
  state: MostLikelyState,
  privateState: PrivateGameState,
  ctx: GameEngineContext
): void {
  privateState.mlVotes = {};
  state.round += 1;
  state.turnPlayerId = ctx.getNextTurnPlayerId(room.players, state.turnPlayerId);
  state.currentPrompt = drawNextMostLikelyPrompt(privateState);
  state.votedPlayerIds = [];
  state.revealedVotes = null;
  state.revealed = false;
  state.winnerIds = [];
}
