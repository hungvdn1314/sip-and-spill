import type {
  GameAction,
  Player,
  UndercoverEliminatedPlayer,
  UndercoverSpyState
} from '../../shared/types';
import { shuffleArray, UNDERCOVER_WORD_PAIRS } from '../data/decks';
import type {
  ActionResult,
  GameEngineContext,
  PrivateGameState,
  RoomStateData
} from './index';

function resolveSpyCount(playerCount: number, requested?: 1 | 2 | 3): number {
  if (playerCount <= 2) {
    return 1;
  }
  const maxAllowed = Math.max(1, Math.floor((playerCount - 1) / 2));
  if (requested === 1 || requested === 2 || requested === 3) {
    return Math.min(requested, maxAllowed);
  }
  if (playerCount >= 9) return Math.min(3, maxAllowed);
  if (playerCount >= 6) return Math.min(2, maxAllowed);
  return 1;
}

function drawWordPair(privateState: PrivateGameState) {
  const usedIds = privateState.spySecret?.usedPairIds ?? new Set<string>();
  let available = UNDERCOVER_WORD_PAIRS.filter((pair) => !usedIds.has(pair.id));
  if (available.length === 0) {
    usedIds.clear();
    available = [...UNDERCOVER_WORD_PAIRS];
  }
  const chosen = shuffleArray(available)[0];
  usedIds.add(chosen.id);
  return { chosen, usedIds };
}

function normalizeGuessWord(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
}

export function initUndercoverSpyState(
  room: RoomStateData,
  privateState: PrivateGameState,
  requestedSpyCount?: 1 | 2 | 3,
  includeMrWhite = false
): UndercoverSpyState {
  // Chia bài cho toàn bộ người đang ngồi trong bàn kể cả ai tạm tắt màn hình / chuyển app
  const participants = room.players;
  const participantIds = participants.map((p) => p.id);
  const hasMrWhite = Boolean(includeMrWhite && participantIds.length >= 4);
  const maxSpiesForPool = hasMrWhite
    ? Math.max(1, Math.floor((participantIds.length - 2) / 2))
    : undefined;
  let spyCount = resolveSpyCount(participantIds.length, requestedSpyCount);
  if (maxSpiesForPool !== undefined) {
    spyCount = Math.min(spyCount, maxSpiesForPool);
  }

  const shuffledIds = shuffleArray(participantIds);
  const spyPlayerIds = new Set(shuffledIds.slice(0, spyCount));
  const mrWhitePlayerId = hasMrWhite ? (shuffledIds[spyCount] ?? null) : null;
  const { chosen, usedIds } = drawWordPair(privateState);

  privateState.spySecret = {
    civilianWord: chosen.civilian,
    spyWord: chosen.spy,
    spyPlayerIds,
    mrWhitePlayerId,
    participantIds: new Set(participantIds),
    votes: {},
    usedPairIds: usedIds
  };

  const firstPlayer = participants.find((p) => p.connected) ?? participants[0];
  return {
    gameId: 'undercover_spy',
    round: 1,
    turnPlayerId: firstPlayer ? firstPlayer.id : '',
    stage: 'describe',
    spyCount,
    hasMrWhite: Boolean(mrWhitePlayerId),
    mrWhiteGuessTargetId: null,
    mrWhiteLastGuess: null,
    category: chosen.category,
    alivePlayerIds: participantIds,
    eliminatedPlayers: [],
    speakOrder: shuffleArray(participantIds),
    votedPlayerIds: [],
    revealedVotes: null,
    lastEliminated: null,
    lastRoundTied: false,
    winnerFaction: null,
    mySecret: null,
    revealedSummary: null
  };
}

export function projectUndercoverStateForViewer(
  state: UndercoverSpyState,
  privateState: PrivateGameState,
  viewerPlayerId?: string
): UndercoverSpyState {
  const cloned = structuredClone(state);
  const secret = privateState.spySecret;
  if (!secret) {
    cloned.mySecret = null;
    cloned.revealedSummary = null;
    return cloned;
  }

  const isParticipant = Boolean(
    viewerPlayerId && secret.participantIds.has(viewerPlayerId)
  );
  const isSpy = Boolean(
    viewerPlayerId && secret.spyPlayerIds.has(viewerPlayerId)
  );
  const isMrWhite = Boolean(
    viewerPlayerId && secret.mrWhitePlayerId === viewerPlayerId
  );

  if (cloned.stage === 'finished') {
    cloned.revealedSummary = {
      civilianWord: secret.civilianWord,
      spyWord: secret.spyWord,
      spyPlayerIds: Array.from(secret.spyPlayerIds),
      ...(secret.mrWhitePlayerId
        ? { mrWhitePlayerId: secret.mrWhitePlayerId }
        : {})
    };
    cloned.mySecret = isParticipant
      ? {
          word: isMrWhite ? '' : isSpy ? secret.spyWord : secret.civilianWord,
          role: isMrWhite ? 'mr_white' : isSpy ? 'spy' : 'civilian',
          isMrWhite
        }
      : null;
    return cloned;
  }

  cloned.revealedSummary = null;
  cloned.mySecret = isParticipant
    ? isMrWhite
      ? { word: '', isMrWhite: true }
      : { word: isSpy ? secret.spyWord : secret.civilianWord }
    : null;
  return cloned;
}

export function evaluateUndercoverWinCondition(
  room: RoomStateData,
  state: UndercoverSpyState,
  privateState: PrivateGameState,
  ctx: GameEngineContext
): void {
  const secret = privateState.spySecret;
  if (!secret || state.stage === 'finished') {
    return;
  }

  const remainingSpies = state.alivePlayerIds.filter((id) =>
    secret.spyPlayerIds.has(id)
  );
  const mrWhiteAlive = Boolean(
    secret.mrWhitePlayerId && state.alivePlayerIds.includes(secret.mrWhitePlayerId)
  );
  const remainingCivilians = state.alivePlayerIds.filter(
    (id) => !secret.spyPlayerIds.has(id) && id !== secret.mrWhitePlayerId
  );
  const infiltratorsCount = remainingSpies.length + (mrWhiteAlive ? 1 : 0);

  if (infiltratorsCount === 0) {
    state.winnerFaction = 'civilians';
    state.stage = 'finished';
    ctx.recordStat?.('round_played');
    ctx.addFeed(
      'game',
      'Phe Dân Thường chiến thắng! Toàn bộ Gián Điệp đã bị tìm ra.'
    );
    return;
  }

  if (
    state.alivePlayerIds.length > 0 &&
    infiltratorsCount >= remainingCivilians.length
  ) {
    state.winnerFaction = 'spies';
    state.stage = 'finished';
    for (const civId of remainingCivilians) {
      ctx.awardGameSips(civId, 2, 'phe Gián Điệp lật kèo thắng');
    }
    for (const spyId of secret.spyPlayerIds) {
      ctx.recordStat?.('spy_win', spyId);
    }
    if (secret.mrWhitePlayerId && mrWhiteAlive) {
      ctx.recordStat?.('spy_win', secret.mrWhitePlayerId);
    }
    ctx.recordStat?.('round_played');
    ctx.addFeed(
      'game',
      'Phe Gián Điệp lật kèo thành công! Dân Thường còn lại uống +2 ngụm.'
    );
  }
}

export function handleUndercoverSpyAction(
  room: RoomStateData,
  state: UndercoverSpyState,
  privateState: PrivateGameState,
  player: Player,
  action: Extract<GameAction, { gameId: 'undercover_spy' }>,
  ctx: GameEngineContext
): ActionResult {
  const secret = privateState.spySecret;
  if (!secret) {
    return {
      ok: false,
      code: 'INVALID_ACTION',
      message: 'Dữ liệu ván Gián Điệp chưa được khởi tạo.'
    };
  }

  switch (action.type) {
    case 'open_voting': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chỉ chủ phòng hoặc người cầm trịch mới có thể mở bỏ phiếu.'
        };
      }
      if (state.stage !== 'describe') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hiện không ở giai đoạn mô tả từ khóa.'
        };
      }

      secret.votes = {};
      state.votedPlayerIds = [];
      state.revealedVotes = null;
      state.lastEliminated = null;
      state.lastRoundTied = false;
      state.stage = 'voting';
      ctx.addFeed('game', 'Mở bỏ phiếu kín tìm Gián Điệp!', player);
      return { ok: true, changed: true };
    }

    case 'cast_vote': {
      if (state.stage !== 'voting') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hiện chưa mở bỏ phiếu.'
        };
      }
      if (!state.alivePlayerIds.includes(player.id)) {
        return {
          ok: false,
          code: 'UNAUTHORIZED',
          message: 'Bạn đã bị loại ở vòng trước, hãy theo dõi cả bàn tiếp tục nhé!'
        };
      }
      if (!state.alivePlayerIds.includes(action.targetPlayerId)) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Chỉ có thể bỏ phiếu cho người chơi còn trong ván.'
        };
      }
      if (state.alivePlayerIds.length > 1 && action.targetPlayerId === player.id) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Không thể tự bỏ phiếu loại chính mình.'
        };
      }

      secret.votes[player.id] = action.targetPlayerId;
      state.votedPlayerIds = Object.keys(secret.votes);
      return { ok: true, changed: true };
    }

    case 'reveal_votes': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chỉ chủ phòng hoặc người cầm trịch mới có thể lật phiếu.'
        };
      }
      if (state.stage !== 'voting') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hiện chưa tới bước lật phiếu.'
        };
      }

      const aliveSet = new Set(state.alivePlayerIds);
      const counts = new Map<string, number>();
      const cleanVotes: Record<string, string> = {};

      for (const [voterId, targetId] of Object.entries(secret.votes)) {
        if (aliveSet.has(voterId) && aliveSet.has(targetId)) {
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

      const topIds: string[] = [];
      if (maxVotes > 0) {
        for (const id of state.alivePlayerIds) {
          if ((counts.get(id) ?? 0) === maxVotes) {
            topIds.push(id);
          }
        }
      }

      state.revealedVotes = cleanVotes;

      if (topIds.length !== 1) {
        state.lastRoundTied = true;
        state.lastEliminated = null;
        state.stage = 'reveal';
        ctx.addFeed(
          'game',
          'Phiếu hòa! Chưa ai bị loại ở vòng này — cả bàn nâng ly rồi mô tả tiếp!',
          player
        );
        return { ok: true, changed: true };
      }

      const eliminatedId = topIds[0];
      const eliminatedPlayer = room.players.find((p) => p.id === eliminatedId);
      const isEliminatedMrWhite = secret.mrWhitePlayerId === eliminatedId;
      const role: 'civilian' | 'spy' | 'mr_white' = isEliminatedMrWhite
        ? 'mr_white'
        : secret.spyPlayerIds.has(eliminatedId)
          ? 'spy'
          : 'civilian';

      const eliminatedEntry: UndercoverEliminatedPlayer = {
        playerId: eliminatedId,
        nickname: eliminatedPlayer?.nickname ?? 'Bạn chơi',
        role
      };

      state.alivePlayerIds = state.alivePlayerIds.filter((id) => id !== eliminatedId);
      state.speakOrder = state.speakOrder.filter((id) => id !== eliminatedId);
      state.eliminatedPlayers.push(eliminatedEntry);
      state.lastEliminated = eliminatedEntry;
      state.lastRoundTied = false;

      if (state.turnPlayerId === eliminatedId && state.alivePlayerIds.length > 0) {
        state.turnPlayerId = state.alivePlayerIds[0];
      }

      if (isEliminatedMrWhite) {
        state.stage = 'mr_white_guess';
        state.mrWhiteGuessTargetId = eliminatedId;
        state.mrWhiteLastGuess = null;
        ctx.addFeed(
          'game',
          `${eliminatedEntry.nickname} chính là Kẻ Trắng Tay (Mr. White)! Cơ hội cuối để đoán từ khóa Dân Thường!`,
          player
        );
        return { ok: true, changed: true };
      }

      state.stage = 'reveal';
      const roleLabel = role === 'spy' ? 'Gián Điệp' : 'Dân Thường';
      ctx.awardGameSips(
        eliminatedId,
        2,
        `bị nghi ngờ & loại khỏi vòng (${roleLabel})`
      );

      evaluateUndercoverWinCondition(room, state, privateState, ctx);
      return { ok: true, changed: true };
    }

    case 'mr_white_guess': {
      if (state.stage !== 'mr_white_guess') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hiện không ở lượt đoán từ khóa của Mr. White.'
        };
      }
      if (player.id !== state.mrWhiteGuessTargetId && !player.isHost) {
        return {
          ok: false,
          code: 'UNAUTHORIZED',
          message: 'Chỉ Mr. White vừa bị loại (hoặc chủ bàn) mới được nhập đáp án.'
        };
      }
      const rawGuess = typeof action.guess === 'string' ? action.guess.trim() : '';
      if (!rawGuess) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hãy nhập từ khóa bạn đoán nhé!'
        };
      }

      state.mrWhiteLastGuess = rawGuess;
      const targetId = state.mrWhiteGuessTargetId ?? player.id;
      const matched =
        normalizeGuessWord(rawGuess) === normalizeGuessWord(secret.civilianWord);

      if (matched) {
        state.winnerFaction = 'mr_white';
        state.stage = 'finished';
        state.mrWhiteGuessTargetId = null;
        const remainingCivilians = state.alivePlayerIds.filter(
          (id) => !secret.spyPlayerIds.has(id) && id !== secret.mrWhitePlayerId
        );
        for (const civId of remainingCivilians) {
          ctx.awardGameSips(civId, 2, 'Mr. White đoán trúng từ khóa lật kèo');
        }
        ctx.recordStat?.('spy_win', targetId);
        ctx.recordStat?.('round_played');
        ctx.addFeed(
          'game',
          `CHẤN ĐỘNG! Mr. White đoán đúng từ "${secret.civilianWord}" và lật kèo chiến thắng!`,
          player
        );
        return { ok: true, changed: true };
      }

      state.stage = 'reveal';
      state.mrWhiteGuessTargetId = null;
      ctx.awardGameSips(
        targetId,
        2,
        `Mr. White đoán trượt ("${rawGuess}")`
      );
      evaluateUndercoverWinCondition(room, state, privateState, ctx);
      return { ok: true, changed: true };
    }

    case 'next_round': {
      if (player.id !== state.turnPlayerId && !player.isHost) {
        return {
          ok: false,
          code: 'NOT_YOUR_TURN',
          message: 'Chỉ chủ phòng hoặc người cầm trịch mới có thể sang vòng mới.'
        };
      }
      if (state.stage !== 'reveal') {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Hãy lật phiếu xong trước khi sang vòng tiếp theo.'
        };
      }

      secret.votes = {};
      state.votedPlayerIds = [];
      state.revealedVotes = null;
      state.lastEliminated = null;
      state.lastRoundTied = false;
      state.round += 1;
      state.speakOrder = shuffleArray(state.alivePlayerIds);
      state.stage = 'describe';
      ctx.addFeed('game', `Bước vào vòng ${state.round} của Gián Điệp Bàn Nhậu.`, player);
      return { ok: true, changed: true };
    }

    case 'new_match': {
      if (!player.isHost) {
        return {
          ok: false,
          code: 'UNAUTHORIZED',
          message: 'Chỉ chủ phòng mới có thể mở ván Gián Điệp mới.'
        };
      }

      const nextState = initUndercoverSpyState(
        room,
        privateState,
        (state.spyCount === 1 || state.spyCount === 2 || state.spyCount === 3
          ? state.spyCount
          : undefined),
        state.hasMrWhite
      );
      room.gameState = nextState;
      ctx.addFeed('game', `${player.nickname} chia từ khóa mới cho ván Gián Điệp tiếp theo!`, player);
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

export function advanceUndercoverTurn(
  room: RoomStateData,
  state: UndercoverSpyState,
  privateState: PrivateGameState,
  ctx: GameEngineContext
): void {
  if (state.stage === 'reveal' && privateState.spySecret) {
    privateState.spySecret.votes = {};
    state.votedPlayerIds = [];
    state.revealedVotes = null;
    state.lastEliminated = null;
    state.lastRoundTied = false;
    state.round += 1;
    state.speakOrder = shuffleArray(state.alivePlayerIds);
    state.stage = 'describe';
    return;
  }

  const aliveSet = new Set(state.alivePlayerIds);
  const alivePlayers = room.players.filter((p) => aliveSet.has(p.id));
  if (alivePlayers.length > 0) {
    state.turnPlayerId = ctx.getNextTurnPlayerId(alivePlayers, state.turnPlayerId);
  }
}
