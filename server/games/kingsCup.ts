import { MAX_RULE_LENGTH } from '../../shared/constants';
import {
  formatKingsCupForbiddenWord,
  formatKingsCupHouseRule
} from '../../shared/formatting';
import type {
  CardRank,
  CardSuit,
  GameAction,
  KingsCupState,
  Player
} from '../../shared/types';
import { validateBoundedText } from '../../shared/validation';
import { KINGS_CUP_RULES, shuffleArray } from '../data/decks';
import type {
  ActionResult,
  GameEngineContext,
  PrivateCard,
  PrivateGameState,
  RoomStateData
} from './index';

const SUITS: readonly CardSuit[] = ['S', 'H', 'D', 'C'];
const RANKS: readonly CardRank[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K'
];

export function buildShuffledKingsCupDeck(): PrivateCard[] {
  const cards: PrivateCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      cards.push({
        id: `${rank}-${suit}`,
        rank,
        suit
      });
    }
  }
  return shuffleArray(cards);
}

export function initKingsCupState(
  room: RoomStateData,
  privateState: PrivateGameState
): KingsCupState {
  const deck = buildShuffledKingsCupDeck();
  privateState.kingsCupDeck = deck;

  const firstPlayer = room.players.find((p) => p.connected) ?? room.players[0];

  return {
    gameId: 'kings_cup',
    round: 1,
    turnPlayerId: firstPlayer ? firstPlayer.id : '',
    deckRemaining: deck.length,
    drawnCount: 0,
    currentCard: null,
    kingsCupCount: 0,
    customRules: [],
    buddyPair: null,
    requiresTargetPick: false,
    requiresRuleInput: false,
    reflexRound: null,
    awaitingResolution: false,
    gameOverReason: null,
    fourthKingTriggered: false,
    lastResolutionNote: null
  };
}

export function syncReflexStageByClock(
  state: KingsCupState,
  privateState: PrivateGameState,
  now = Date.now()
): boolean {
  const reflex = state.reflexRound;
  if (!reflex || reflex.stage !== 'arming' || !privateState.reflexStartMs) {
    return false;
  }

  const beatMs =
    typeof privateState.reflexBeatMs === 'number' && privateState.reflexBeatMs > 0
      ? privateState.reflexBeatMs
      : 700;
  const elapsed = Math.max(0, now - privateState.reflexStartMs);

  if (elapsed >= 3 * beatMs) {
    reflex.stage = 'go';
    reflex.beat = null;
    reflex.active = true;
    privateState.reflexStartMs = null;
    return true;
  }

  const nextBeat: 3 | 2 | 1 =
    elapsed >= 2 * beatMs ? 1 : elapsed >= beatMs ? 2 : 3;
  if (reflex.beat !== nextBeat) {
    reflex.beat = nextBeat;
    return true;
  }

  return false;
}

function finalizeReflexRound(
  room: RoomStateData,
  state: KingsCupState,
  ctx: GameEngineContext,
  isEarlyResolve: boolean
): void {
  const reflex = state.reflexRound;
  if (!reflex || reflex.stage !== 'go' || !reflex.active) {
    return;
  }

  const connectedPlayers = room.players.filter((p) => p.connected);
  const tappedIds = new Set(reflex.tappedOrder.map((entry) => entry.playerId));

  if (isEarlyResolve) {
    const untapped = connectedPlayers.find((p) => !tappedIds.has(p.id));
    if (untapped) {
      reflex.loserId = untapped.id;
      reflex.stage = 'done';
      reflex.beat = null;
      reflex.active = false;
      if (reflex.tappedOrder[0]) {
        ctx.recordStat?.('reflex_fastest', reflex.tappedOrder[0].playerId);
      }
      ctx.recordStat?.('reflex_slowest', untapped.id);
      ctx.awardGameSips(untapped.id, 1, 'chưa kịp chạm Bàn Tay Nhanh (lá 5)');
      return;
    }
  }

  if (connectedPlayers.length > 1 && reflex.tappedOrder.length > 0) {
    const fastest = reflex.tappedOrder[0];
    const slowest = reflex.tappedOrder[reflex.tappedOrder.length - 1];
    reflex.loserId = slowest.playerId;
    reflex.stage = 'done';
    reflex.beat = null;
    reflex.active = false;
    ctx.recordStat?.('reflex_fastest', fastest.playerId);
    ctx.recordStat?.('reflex_slowest', slowest.playerId);
    ctx.awardGameSips(slowest.playerId, 1, 'chạm chậm nhất ở Bàn Tay Nhanh (lá 5)');
    return;
  }

  reflex.loserId = null;
  reflex.stage = 'done';
  reflex.beat = null;
  reflex.active = false;
}

export function handleKingsCupAction(
  room: RoomStateData,
  state: KingsCupState,
  privateState: PrivateGameState,
  player: Player,
  action: Extract<GameAction, { gameId: 'kings_cup' }>,
  ctx: GameEngineContext
): ActionResult {
  if (action.type === 'tap_reflex') {
    syncReflexStageByClock(state, privateState);
    if (!state.reflexRound || state.reflexRound.stage !== 'go' || !state.reflexRound.active) {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Chờ đèn chuyển xanh rồi mới chạm!'
      };
    }

    const alreadyTapped = state.reflexRound.tappedOrder.some(
      (entry) => entry.playerId === player.id
    );
    if (alreadyTapped) {
      return { ok: true, changed: false };
    }

    state.reflexRound.tappedOrder.push({
      playerId: player.id,
      nickname: player.nickname,
      at: Date.now()
    });

    const connectedPlayers = room.players.filter((p) => p.connected);
    const tappedIds = new Set(state.reflexRound.tappedOrder.map((e) => e.playerId));
    const allConnectedTapped = connectedPlayers.every((p) => tappedIds.has(p.id));

    if (allConnectedTapped) {
      finalizeReflexRound(room, state, ctx, false);
    }

    return { ok: true, changed: true };
  }

  if (action.type === 'remove_rule') {
    if (typeof action.ruleId !== 'string') {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Thiếu mã luật cần gỡ.'
      };
    }

    const idx = state.customRules.findIndex((rule) => rule.id === action.ruleId);
    if (idx === -1) {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Không tìm thấy luật cần gỡ.'
      };
    }

    const targetRule = state.customRules[idx];
    if (!player.isHost && targetRule.authorPlayerId !== player.id) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ chủ phòng hoặc người đặt luật mới có thể gỡ luật này.'
      };
    }

    state.customRules.splice(idx, 1);
    ctx.addFeed('game', `${player.nickname} đã gỡ luật: "${targetRule.text}"`, player);
    return { ok: true, changed: true };
  }

  // Turn-gated actions: draw_card, pick_target, add_rule, start_reflex, resolve_turn, reshuffle_deck
  if (player.id !== state.turnPlayerId && !player.isHost) {
    return {
      ok: false,
      code: 'NOT_YOUR_TURN',
      message: 'Chưa tới lượt của bạn.'
    };
  }

  switch (action.type) {
    case 'draw_card': {
      if (
        state.awaitingResolution ||
        state.gameOverReason !== null ||
        privateState.kingsCupDeck.length === 0
      ) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hãy hoàn tất lượt hiện tại trước khi rút lá mới.'
        };
      }

      const drawn = privateState.kingsCupDeck.pop();
      if (!drawn) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Bộ bài đã hết lá.'
        };
      }

      ctx.clearReflexCountdown?.();
      privateState.reflexStartMs = null;
      const rule = KINGS_CUP_RULES[drawn.rank];
      state.deckRemaining = privateState.kingsCupDeck.length;
      state.drawnCount += 1;
      state.currentCard = {
        id: drawn.id,
        rank: drawn.rank,
        suit: drawn.suit,
        ruleTitle: rule.ruleTitle,
        ruleDescription: rule.ruleDescription,
        drawnByPlayerId: player.id,
        drawnByNickname: player.nickname
      };
      state.awaitingResolution = true;
      state.requiresTargetPick = false;
      state.requiresRuleInput = false;
      state.reflexRound = null;
      state.lastResolutionNote = null;

      ctx.addFeed(
        'game',
        `${player.nickname} rút được lá ${drawn.rank} — ${rule.ruleTitle}.`,
        player
      );

      if (drawn.rank === '3') {
        ctx.awardGameSips(player.id, 1, 'rút trúng lá 3 (Tự Thưởng)');
      } else if (drawn.rank === '2' || drawn.rank === '8') {
        if (room.players.length > 1) {
          state.requiresTargetPick = true;
        }
      } else if (drawn.rank === '5') {
        state.reflexRound = {
          stage: 'ready',
          beat: null,
          active: false,
          tappedOrder: [],
          loserId: null
        };
      } else if (drawn.rank === '10' || drawn.rank === 'J') {
        state.requiresRuleInput = true;
      } else if (drawn.rank === 'K') {
        state.kingsCupCount += 1;
        if (state.kingsCupCount === 4) {
          state.fourthKingTriggered = true;
          ctx.awardGameSips(player.id, 3, 'rút trúng lá K thứ 4 (Ly Vua)');
          ctx.addFeed(
            'game',
            'Lá K thứ 4 đã lộ diện! Ly Vua +3 ngụm — tiếp tục rút hết 52 lá!',
            player
          );
        } else {
          ctx.addFeed(
            'game',
            `Ly Vua đã có ${state.kingsCupCount}/4 lá K!`,
            player
          );
        }
      }

      if (state.deckRemaining === 0 && state.gameOverReason === null) {
        state.gameOverReason = 'deck_empty';
        state.awaitingResolution = true;
      }

      return { ok: true, changed: true };
    }

    case 'start_reflex': {
      if (!state.reflexRound || state.reflexRound.stage !== 'ready') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Không thể bắt đầu Bàn Tay Nhanh ở trạng thái hiện tại.'
        };
      }

      state.reflexRound.stage = 'arming';
      state.reflexRound.beat = 3;
      state.reflexRound.active = false;
      privateState.reflexStartMs = Date.now();
      ctx.addFeed('game', `${player.nickname} bắt đầu Bàn Tay Nhanh!`, player);
      ctx.scheduleReflexCountdown?.();
      return { ok: true, changed: true };
    }

    case 'pick_target': {
      if (
        !state.awaitingResolution ||
        !state.requiresTargetPick ||
        !state.currentCard
      ) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Lá bài hiện tại không yêu cầu chọn người chơi.'
        };
      }

      const target = room.players.find((p) => p.id === action.targetPlayerId);
      if (!target) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Không tìm thấy bạn nhậu được chọn trong phòng.'
        };
      }

      if (
        room.players.length > 1 &&
        target.id === state.currentCard.drawnByPlayerId
      ) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hãy chọn một người bạn khác trong bàn!'
        };
      }

      if (state.currentCard.rank === '2') {
        ctx.awardGameSips(
          target.id,
          2,
          `được ${state.currentCard.drawnByNickname} chỉ định (lá 2)`
        );
        state.lastResolutionNote = `Đã chỉ định ${target.nickname} uống +2 ngụm!`;
      } else if (state.currentCard.rank === '8') {
        state.buddyPair = [state.currentCard.drawnByPlayerId, target.id];
        state.lastResolutionNote = `${state.currentCard.drawnByNickname} & ${target.nickname} đã trở thành Bạn Nhậu Đồng Minh!`;
        ctx.addFeed(
          'game',
          `${state.currentCard.drawnByNickname} và ${target.nickname} trở thành Bạn Nhậu Đồng Minh!`,
          player
        );
      }

      state.requiresTargetPick = false;
      return { ok: true, changed: true };
    }

    case 'add_rule': {
      if (
        !state.awaitingResolution ||
        !state.requiresRuleInput ||
        !state.currentCard
      ) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Lá bài hiện tại không yêu cầu nhập luật mới.'
        };
      }

      const isForbiddenWord = state.currentCard.rank === 'J';
      const validated = validateBoundedText(
        action.ruleText,
        MAX_RULE_LENGTH,
        isForbiddenWord ? 'Từ cấm' : 'Luật bàn nhậu'
      );
      if (!validated.ok) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: validated.error
        };
      }

      const formattedRule = isForbiddenWord
        ? formatKingsCupForbiddenWord(validated.value)
        : formatKingsCupHouseRule(validated.value);

      state.customRules.push({
        id: ctx.createId('rule'),
        text: formattedRule,
        authorNickname: player.nickname,
        authorPlayerId: player.id,
        kind: isForbiddenWord ? 'forbidden_word' : 'house_rule'
      });
      state.requiresRuleInput = false;
      state.lastResolutionNote = `Đã ghim: ${formattedRule}`;

      ctx.addFeed(
        'game',
        `${player.nickname} đặt luật mới: "${formattedRule}"`,
        player
      );

      return { ok: true, changed: true };
    }

    case 'resolve_turn': {
      if (
        !state.awaitingResolution ||
        state.requiresTargetPick ||
        state.requiresRuleInput
      ) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Vui lòng hoàn thành yêu cầu của lá bài trước khi qua lượt.'
        };
      }

      advanceKingsCupTurn(room, state, ctx, privateState);
      return { ok: true, changed: true };
    }

    case 'reshuffle_deck': {
      if (state.deckRemaining > 0 && state.gameOverReason !== 'deck_empty') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Bộ bài vẫn còn lá, hãy rút hết 52 lá trước khi xáo lại.'
        };
      }
      if (state.requiresTargetPick || state.requiresRuleInput) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Vui lòng hoàn thành yêu cầu của lá bài cuối trước khi xáo lại.'
        };
      }

      ctx.clearReflexCountdown?.();
      privateState.reflexStartMs = null;
      const freshDeck = buildShuffledKingsCupDeck();
      privateState.kingsCupDeck = freshDeck;
      state.deckRemaining = freshDeck.length;
      state.drawnCount = 0;
      state.kingsCupCount = 0;
      state.fourthKingTriggered = false;
      state.currentCard = null;
      state.awaitingResolution = false;
      state.requiresTargetPick = false;
      state.requiresRuleInput = false;
      state.reflexRound = null;
      state.gameOverReason = null;
      state.lastResolutionNote =
        'Đã xáo lại bộ 52 lá mới! Giữ nguyên luật ghim & đồng minh.';
      state.round += 1;
      state.turnPlayerId = ctx.getNextTurnPlayerId(room.players, state.turnPlayerId);

      ctx.addFeed(
        'game',
        `${player.nickname} đã xáo lại bộ 52 lá mới để chơi tiếp!`,
        player
      );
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

export function advanceKingsCupTurn(
  room: RoomStateData,
  state: KingsCupState,
  ctx: GameEngineContext,
  privateState?: PrivateGameState
): void {
  ctx.clearReflexCountdown?.();
  if (privateState) {
    privateState.reflexStartMs = null;
  }
  if (state.reflexRound?.stage === 'go' && state.reflexRound.active) {
    finalizeReflexRound(room, state, ctx, true);
  }

  if (state.gameOverReason === 'deck_empty') {
    state.awaitingResolution = false;
    state.requiresTargetPick = false;
    state.requiresRuleInput = false;
    room.phase = 'summary';
    ctx.addFeed('game', 'Đã rút hết 52 lá bài! Ván Bài Hoàng Đế khép lại.');
    return;
  }

  state.awaitingResolution = false;
  state.requiresTargetPick = false;
  state.requiresRuleInput = false;
  state.reflexRound = null;
  state.lastResolutionNote = null;
  state.round += 1;
  state.turnPlayerId = ctx.getNextTurnPlayerId(room.players, state.turnPlayerId);
  ctx.recordStat?.('round_played');
}
