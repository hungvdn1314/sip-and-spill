import { DEEP_TALK_DEPTHS, DEEP_TALK_TOPICS } from '../../shared/constants';
import type {
  DeepTalkDepth,
  DeepTalkPrompt,
  DeepTalkState,
  DeepTalkTopic,
  GameAction,
  Player
} from '../../shared/types';
import { DEEP_TALK_DECK, shuffleArray } from '../data/decks';
import type {
  ActionResult,
  GameEngineContext,
  PrivateGameState,
  RoomStateData
} from './index';

const VALID_TOPICS = new Set<string>(DEEP_TALK_TOPICS.map((t) => t.id));
const VALID_DEPTHS = new Set<string>(DEEP_TALK_DEPTHS.map((d) => d.id));

function getPoolForTopicAndDepth(
  topic: DeepTalkTopic,
  depth: DeepTalkDepth
): ReadonlyArray<DeepTalkPrompt> {
  const byTopic =
    topic === 'all'
      ? DEEP_TALK_DECK
      : DEEP_TALK_DECK.filter((item) => item.topic === topic);
  if (depth === 'all') {
    return byTopic;
  }
  const filtered = byTopic.filter((item) => item.depth === depth);
  return filtered.length > 0 ? filtered : byTopic;
}

function drawNextDeepTalkPrompt(
  privateState: PrivateGameState,
  topic: DeepTalkTopic,
  depth: DeepTalkDepth
): { prompt: DeepTalkPrompt; remainingInTopic: number; totalInTopic: number } {
  const pool = getPoolForTopicAndDepth(topic, depth);
  let available = pool.filter((item) => !privateState.deepTalkUsedIds.has(item.id));
  if (available.length === 0) {
    for (const item of pool) {
      privateState.deepTalkUsedIds.delete(item.id);
    }
    available = [...pool];
  }

  const chosen = shuffleArray(available)[0];
  privateState.deepTalkUsedIds.add(chosen.id);
  const remainingInTopic = pool.filter(
    (item) => !privateState.deepTalkUsedIds.has(item.id)
  ).length;

  return {
    prompt: { ...chosen },
    remainingInTopic,
    totalInTopic: pool.length
  };
}

export function initDeepTalkState(
  room: RoomStateData,
  privateState: PrivateGameState,
  topic: DeepTalkTopic = 'all',
  depth: DeepTalkDepth = 'all'
): DeepTalkState {
  privateState.deepTalkUsedIds = new Set<string>();
  const safeTopic: DeepTalkTopic = VALID_TOPICS.has(topic) ? topic : 'all';
  const safeDepth: DeepTalkDepth = VALID_DEPTHS.has(depth) ? depth : 'all';
  const drawn = drawNextDeepTalkPrompt(privateState, safeTopic, safeDepth);
  const firstPlayer = room.players.find((p) => p.connected) ?? room.players[0];

  return {
    gameId: 'deep_talk',
    round: 1,
    turnPlayerId: firstPlayer ? firstPlayer.id : '',
    topic: safeTopic,
    depth: safeDepth,
    currentPrompt: drawn.prompt,
    remainingInTopic: drawn.remainingInTopic,
    totalInTopic: drawn.totalInTopic
  };
}

export function handleDeepTalkAction(
  room: RoomStateData,
  state: DeepTalkState,
  privateState: PrivateGameState,
  player: Player,
  action: Extract<GameAction, { gameId: 'deep_talk' }>,
  ctx: GameEngineContext
): ActionResult {
  if (player.id !== state.turnPlayerId && !player.isHost) {
    return {
      ok: false,
      code: 'NOT_YOUR_TURN',
      message: 'Chưa tới lượt của bạn.'
    };
  }

  switch (action.type) {
    case 'set_topic': {
      if (!VALID_TOPICS.has(action.topic)) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Chủ đề Tâm Sự không hợp lệ.'
        };
      }

      state.topic = action.topic;
      const drawn = drawNextDeepTalkPrompt(privateState, action.topic, state.depth);
      state.currentPrompt = drawn.prompt;
      state.remainingInTopic = drawn.remainingInTopic;
      state.totalInTopic = drawn.totalInTopic;

      const label =
        DEEP_TALK_TOPICS.find((t) => t.id === action.topic)?.label ?? action.topic;
      ctx.addFeed('game', `${player.nickname} chọn chủ đề Tâm Sự: ${label}.`, player);
      return { ok: true, changed: true };
    }

    case 'set_depth': {
      if (!VALID_DEPTHS.has(action.depth)) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Tầng câu hỏi không hợp lệ.'
        };
      }

      state.depth = action.depth;
      const drawn = drawNextDeepTalkPrompt(privateState, state.topic, action.depth);
      state.currentPrompt = drawn.prompt;
      state.remainingInTopic = drawn.remainingInTopic;
      state.totalInTopic = drawn.totalInTopic;

      const label =
        DEEP_TALK_DEPTHS.find((d) => d.id === action.depth)?.label ?? action.depth;
      ctx.addFeed('game', `${player.nickname} chọn tầng câu hỏi: ${label}.`, player);
      return { ok: true, changed: true };
    }

    case 'change_card': {
      const drawn = drawNextDeepTalkPrompt(privateState, state.topic, state.depth);
      state.currentPrompt = drawn.prompt;
      state.remainingInTopic = drawn.remainingInTopic;
      state.totalInTopic = drawn.totalInTopic;
      return { ok: true, changed: true };
    }

    case 'next_card': {
      advanceDeepTalkTurn(room, state, privateState, ctx);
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

export function advanceDeepTalkTurn(
  room: RoomStateData,
  state: DeepTalkState,
  privateState: PrivateGameState,
  ctx: GameEngineContext
): void {
  const drawn = drawNextDeepTalkPrompt(privateState, state.topic, state.depth);
  state.round += 1;
  state.turnPlayerId = ctx.getNextTurnPlayerId(room.players, state.turnPlayerId);
  state.currentPrompt = drawn.prompt;
  state.remainingInTopic = drawn.remainingInTopic;
  state.totalInTopic = drawn.totalInTopic;
}
