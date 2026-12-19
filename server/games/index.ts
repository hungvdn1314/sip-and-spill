import type {
  CardRank,
  CardSuit,
  FeedItem,
  GameAction,
  GameId,
  GameState,
  Player,
  RoomPhase,
  StartGameOptions
} from '../../shared/types';
import {
  advanceDeepTalkTurn,
  handleDeepTalkAction,
  initDeepTalkState
} from './deepTalk';
import {
  advanceKingsCupTurn,
  handleKingsCupAction,
  initKingsCupState
} from './kingsCup';
import {
  advanceMostLikelyTurn,
  handleMostLikelyAction,
  initMostLikelyState
} from './mostLikely';
import {
  advanceNeverHaveIEverTurn,
  handleNeverHaveIEverAction,
  initNeverHaveIEverState
} from './neverHaveIEver';
import {
  advanceParanoiaTurn,
  handleParanoiaAction,
  initParanoiaState
} from './paranoia';
import {
  advanceTruthOrDareTurn,
  handleTruthOrDareAction,
  initTruthOrDareState
} from './truthOrDare';
import {
  advanceUndercoverTurn,
  evaluateUndercoverWinCondition,
  handleUndercoverSpyAction,
  initUndercoverSpyState
} from './undercoverSpy';

export interface PrivateCard {
  id: string;
  rank: CardRank;
  suit: CardSuit;
}

export interface PrivateGameState {
  kingsCupDeck: PrivateCard[];
  todUsedIds: Set<string>;
  mlDeckQueue: Array<{ id: string; text: string }>;
  mlVotes: Record<string, string>;
  nhieDeckQueue: Array<{ id: string; text: string }>;
  deepTalkUsedIds: Set<string>;
  spySecret: {
    civilianWord: string;
    spyWord: string;
    spyPlayerIds: Set<string>;
    mrWhitePlayerId: string | null;
    participantIds: Set<string>;
    votes: Record<string, string>;
    usedPairIds: Set<string>;
  } | null;
  paranoiaSecret: {
    promptText: string;
    usedIds: Set<string>;
  } | null;
  insideJokePool: {
    most_likely: Array<{ id: string; text: string }>;
    truth_or_dare: Array<{ id: string; type: 'truth' | 'dare'; text: string }>;
    never_have_i_ever: Array<{ id: string; text: string }>;
  };
  reflexStartMs?: number | null;
  reflexBeatMs?: number;
}

export interface RoomStateData {
  code: string;
  createdAt: number;
  phase: RoomPhase;
  players: Player[];
  activeGameId: GameId | null;
  gameState: GameState | null;
  feed: FeedItem[];
  stateVersion: number;
}

export type ActionResult =
  | { ok: true; changed: boolean }
  | {
      ok: false;
      code: 'NOT_YOUR_TURN' | 'INVALID_ACTION' | 'UNAUTHORIZED';
      message: string;
    };

export interface GameEngineContext {
  addFeed: (
    type: FeedItem['type'],
    message: string,
    player?: Player
  ) => void;
  awardGameSips: (playerId: string, amount: number, reason: string) => void;
  getNextTurnPlayerId: (players: Player[], currentId: string) => string;
  createId: (prefix: string) => string;
  scheduleReflexCountdown?: () => void;
  clearReflexCountdown?: () => void;
  recordStat?: (
    kind:
      | 'most_likely_target'
      | 'reflex_fastest'
      | 'reflex_slowest'
      | 'spy_win'
      | 'round_played',
    playerId?: string
  ) => void;
}

export function createEmptyPrivateState(): PrivateGameState {
  return {
    kingsCupDeck: [],
    todUsedIds: new Set<string>(),
    mlDeckQueue: [],
    mlVotes: {},
    nhieDeckQueue: [],
    deepTalkUsedIds: new Set<string>(),
    spySecret: null,
    paranoiaSecret: null,
    insideJokePool: {
      most_likely: [],
      truth_or_dare: [],
      never_have_i_ever: []
    },
    reflexStartMs: null
  };
}

export function getNextTurnPlayerId(
  players: Player[],
  currentTurnPlayerId: string
): string {
  if (players.length === 0) {
    return '';
  }

  const currentIdx = players.findIndex((p) => p.id === currentTurnPlayerId);
  const startIdx = currentIdx >= 0 ? currentIdx : -1;

  for (let offset = 1; offset <= players.length; offset += 1) {
    const candidate = players[(startIdx + offset) % players.length];
    if (candidate.connected) {
      return candidate.id;
    }
  }

  return players[(startIdx + 1) % players.length].id;
}

export function createInitialGameState(
  room: RoomStateData,
  privateState: PrivateGameState,
  gameId: GameId,
  options?: StartGameOptions
): GameState {
  switch (gameId) {
    case 'kings_cup':
      return initKingsCupState(room, privateState);
    case 'truth_or_dare':
      return initTruthOrDareState(
        room,
        privateState,
        options?.intensity ?? 'chill'
      );
    case 'most_likely':
      return initMostLikelyState(room, privateState);
    case 'never_have_i_ever':
      return initNeverHaveIEverState(room, privateState);
    case 'undercover_spy':
      return initUndercoverSpyState(
        room,
        privateState,
        options?.spyCount,
        options?.includeMrWhite
      );
    case 'deep_talk':
      return initDeepTalkState(
        room,
        privateState,
        options?.topic ?? 'all',
        options?.depth ?? 'all'
      );
    case 'paranoia':
      return initParanoiaState(room, privateState);
  }
}

export function dispatchGameAction(
  room: RoomStateData,
  privateState: PrivateGameState,
  player: Player,
  action: GameAction,
  ctx: GameEngineContext
): ActionResult {
  if (!room.gameState || room.phase !== 'playing') {
    return {
      ok: false,
      code: 'INVALID_ACTION',
      message: 'Hiện không có trò chơi nào đang diễn ra.'
    };
  }

  if (room.gameState.gameId !== action.gameId) {
    return {
      ok: false,
      code: 'INVALID_ACTION',
      message: 'Hành động không khớp với trò chơi đang mở.'
    };
  }

  switch (action.gameId) {
    case 'kings_cup':
      return handleKingsCupAction(
        room,
        room.gameState as Extract<GameState, { gameId: 'kings_cup' }>,
        privateState,
        player,
        action,
        ctx
      );
    case 'truth_or_dare':
      return handleTruthOrDareAction(
        room,
        room.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>,
        privateState,
        player,
        action,
        ctx
      );
    case 'most_likely':
      return handleMostLikelyAction(
        room,
        room.gameState as Extract<GameState, { gameId: 'most_likely' }>,
        privateState,
        player,
        action,
        ctx
      );
    case 'never_have_i_ever':
      return handleNeverHaveIEverAction(
        room,
        room.gameState as Extract<GameState, { gameId: 'never_have_i_ever' }>,
        privateState,
        player,
        action,
        ctx
      );
    case 'undercover_spy':
      return handleUndercoverSpyAction(
        room,
        room.gameState as Extract<GameState, { gameId: 'undercover_spy' }>,
        privateState,
        player,
        action,
        ctx
      );
    case 'deep_talk':
      return handleDeepTalkAction(
        room,
        room.gameState as Extract<GameState, { gameId: 'deep_talk' }>,
        privateState,
        player,
        action,
        ctx
      );
    case 'paranoia':
      return handleParanoiaAction(
        room,
        room.gameState as Extract<GameState, { gameId: 'paranoia' }>,
        privateState,
        player,
        action,
        ctx
      );
    default:
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Hành động trò chơi không hợp lệ.'
      };
  }
}

export function advanceTurnByHost(
  room: RoomStateData,
  privateState: PrivateGameState,
  ctx: GameEngineContext
): boolean {
  if (!room.gameState || room.phase !== 'playing') {
    return false;
  }

  switch (room.gameState.gameId) {
    case 'kings_cup':
      advanceKingsCupTurn(room, room.gameState, ctx, privateState);
      return true;
    case 'truth_or_dare':
      advanceTruthOrDareTurn(room, room.gameState, ctx);
      return true;
    case 'most_likely':
      advanceMostLikelyTurn(room, room.gameState, privateState, ctx);
      return true;
    case 'never_have_i_ever':
      advanceNeverHaveIEverTurn(room, room.gameState, privateState, ctx);
      return true;
    case 'undercover_spy':
      advanceUndercoverTurn(room, room.gameState, privateState, ctx);
      return true;
    case 'deep_talk':
      advanceDeepTalkTurn(room, room.gameState, privateState, ctx);
      return true;
    case 'paranoia':
      advanceParanoiaTurn(room, room.gameState, privateState, ctx);
      return true;
  }
}

export function cleanupRemovedPlayerFromGame(
  room: RoomStateData,
  privateState: PrivateGameState,
  removedId: string,
  remainingPlayers: Player[],
  ctx: GameEngineContext
): void {
  const gs = room.gameState;
  if (!gs) {
    return;
  }

  if (gs.turnPlayerId === removedId) {
    if (remainingPlayers.length === 0) {
      gs.turnPlayerId = '';
    } else {
      const nextFromFull = getNextTurnPlayerId(room.players, removedId);
      if (nextFromFull && nextFromFull !== removedId) {
        gs.turnPlayerId = nextFromFull;
      } else {
        const firstConnected =
          remainingPlayers.find((p) => p.connected) ?? remainingPlayers[0];
        gs.turnPlayerId = firstConnected.id;
      }
    }
  }

  if (gs.gameId === 'kings_cup') {
    if (
      gs.buddyPair &&
      (gs.buddyPair[0] === removedId || gs.buddyPair[1] === removedId)
    ) {
      gs.buddyPair = null;
    }

    if (
      gs.currentCard?.drawnByPlayerId === removedId &&
      (gs.requiresTargetPick || gs.requiresRuleInput)
    ) {
      gs.requiresTargetPick = false;
      gs.requiresRuleInput = false;
    }

    if (remainingPlayers.length <= 1) {
      gs.requiresTargetPick = false;
    }

    if (gs.reflexRound && gs.reflexRound.stage === 'go' && gs.reflexRound.active) {
      const remainingConnected = remainingPlayers.filter((p) => p.connected);
      const tappedSet = new Set(gs.reflexRound.tappedOrder.map((e) => e.playerId));
      if (
        remainingConnected.length > 0 &&
        remainingConnected.every((p) => tappedSet.has(p.id))
      ) {
        if (remainingConnected.length > 1) {
          const validTapped = gs.reflexRound.tappedOrder.filter((e) =>
            remainingConnected.some((p) => p.id === e.playerId)
          );
          const slowest = validTapped[validTapped.length - 1];
          if (slowest) {
            gs.reflexRound.loserId = slowest.playerId;
            gs.reflexRound.stage = 'done';
            gs.reflexRound.beat = null;
            gs.reflexRound.active = false;
            ctx.awardGameSips(
              slowest.playerId,
              1,
              'chạm chậm nhất ở Bàn Tay Nhanh (lá 5)'
            );
          } else {
            gs.reflexRound.loserId = null;
            gs.reflexRound.stage = 'done';
            gs.reflexRound.beat = null;
            gs.reflexRound.active = false;
          }
        } else {
          gs.reflexRound.loserId = null;
          gs.reflexRound.stage = 'done';
          gs.reflexRound.beat = null;
          gs.reflexRound.active = false;
        }
      }
    }
  } else if (gs.gameId === 'most_likely') {
    delete privateState.mlVotes[removedId];
    if (!gs.revealed) {
      for (const [voterId, targetId] of Object.entries(privateState.mlVotes)) {
        if (targetId === removedId) {
          delete privateState.mlVotes[voterId];
        }
      }
    }
    gs.votedPlayerIds = Object.keys(privateState.mlVotes);
  } else if (gs.gameId === 'never_have_i_ever') {
    delete gs.responsesByPlayerId[removedId];
  } else if (gs.gameId === 'undercover_spy') {
    gs.alivePlayerIds = gs.alivePlayerIds.filter((id) => id !== removedId);
    gs.speakOrder = gs.speakOrder.filter((id) => id !== removedId);
    if (privateState.spySecret) {
      delete privateState.spySecret.votes[removedId];
      for (const [voterId, targetId] of Object.entries(privateState.spySecret.votes)) {
        if (targetId === removedId) {
          delete privateState.spySecret.votes[voterId];
        }
      }
      gs.votedPlayerIds = Object.keys(privateState.spySecret.votes);
    }
    if (remainingPlayers.length > 0) {
      evaluateUndercoverWinCondition(room, gs, privateState, ctx);
    }
  } else if (gs.gameId === 'paranoia') {
    if (gs.targetPlayerId === removedId && gs.stage === 'dilemma') {
      gs.targetPlayerId = null;
      gs.targetNickname = null;
      gs.stage = 'picking';
      gs.outcome = null;
      gs.revealedPrompt = null;
    }
  }
}
