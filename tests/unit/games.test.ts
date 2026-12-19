import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MAX_CUSTOM_PROMPT_LENGTH,
  MAX_NICKNAME_LENGTH,
  MAX_RULE_LENGTH,
  MAX_SHOUT_LENGTH,
  ROOM_CODE_ALPHABET
} from '../../shared/constants';
import {
  formatKingsCupForbiddenWord,
  formatKingsCupHouseRule,
  formatMostLikelyPrompt,
  formatNeverHaveIEverPrompt,
  formatTruthOrDarePrompt
} from '../../shared/formatting';
import type { GameAction, GameState, KingsCupState, RoomSnapshot } from '../../shared/types';
import {
  isValidAvatarId,
  isValidGameId,
  isValidMoodId,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeText,
  validateBoundedText,
  validateNickname
} from '../../shared/validation';
import {
  DEEP_TALK_DECK,
  MOST_LIKELY_DECK,
  NEVER_HAVE_I_EVER_DECK,
  TRUTH_OR_DARE_DECK,
  UNDERCOVER_WORD_PAIRS
} from '../../server/data/decks';
import { createEmptyPrivateState, type RoomStateData } from '../../server/games';
import {
  buildShuffledKingsCupDeck,
  handleKingsCupAction,
  initKingsCupState,
  syncReflexStageByClock
} from '../../server/games/kingsCup';
import { InMemoryCasAdapter } from '../../server/persistence';
import { RoomStore } from '../../server/roomStore';

function hasNoCountdownTimerFields(value: unknown): boolean {
  const forbiddenKeys = new Set([
    'timer',
    'countdown',
    'timeLeft',
    'remainingSeconds',
    'expiresAt',
    'turnDeadline',
    'turnTimeoutMs'
  ]);

  const stack: unknown[] = [value];
  const seen = new Set<object>();

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object') {
      continue;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);

    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
      continue;
    }

    for (const [key, val] of Object.entries(current as Record<string, unknown>)) {
      if (forbiddenKeys.has(key)) {
        return false;
      }
      stack.push(val);
    }
  }
  return true;
}

function setupRoomWithPlayers(nicknames: string[], reflexBeatMs?: number) {
  const store = new RoomStore(reflexBeatMs ? { reflexBeatMs } : undefined);
  const created = store.createRoom(nicknames[0], 'crown');
  if (!created.ok) {
    throw new Error(created.error);
  }
  const hostRejoin = store.rejoinRoom(
    created.roomCode,
    created.playerId,
    created.sessionToken
  );
  if (!hostRejoin.ok) {
    throw new Error(hostRejoin.message);
  }

  const players: Array<{ playerId: string; sessionToken: string; nickname: string }> = [
    {
      playerId: created.playerId,
      sessionToken: created.sessionToken,
      nickname: hostRejoin.room.players[0].nickname
    }
  ];

  for (let i = 1; i < nicknames.length; i += 1) {
    const joined = store.joinRoom(created.roomCode, nicknames[i], 'beer');
    if (!joined.ok) {
      throw new Error(joined.message);
    }
    players.push({
      playerId: joined.playerId,
      sessionToken: joined.sessionToken,
      nickname: joined.room.players[joined.room.players.length - 1].nickname
    });
  }

  return { store, roomCode: created.roomCode, players };
}

function completeCurrentKingsCupTurn(
  store: RoomStore,
  roomCode: string,
  hostId: string,
  otherPlayerId: string
): RoomSnapshot {
  const snap = store.getSnapshot(roomCode);
  if (!snap || snap.gameState?.gameId !== 'kings_cup') {
    throw new Error('Expected active kings_cup game');
  }
  const gs = snap.gameState;
  const actorId = gs.turnPlayerId || hostId;

  if (gs.requiresTargetPick) {
    const targetId = actorId === otherPlayerId ? hostId : otherPlayerId;
    const res = store.applyGameAction(roomCode, actorId, {
      gameId: 'kings_cup',
      type: 'pick_target',
      targetPlayerId: targetId
    });
    expect(res.ok).toBe(true);
  }

  if (gs.requiresRuleInput) {
    const res = store.applyGameAction(roomCode, actorId, {
      gameId: 'kings_cup',
      type: 'add_rule',
      ruleText: 'Cấm chạm mặt'
    });
    expect(res.ok).toBe(true);
  }

  const resolved = store.applyGameAction(roomCode, actorId, {
    gameId: 'kings_cup',
    type: 'resolve_turn'
  });
  expect(resolved.ok).toBe(true);
  if (!resolved.ok) {
    throw new Error(resolved.message);
  }
  return resolved.room;
}

function drawUntilRank(
  store: RoomStore,
  roomCode: string,
  hostId: string,
  otherPlayerId: string,
  targetRanks: ReadonlySet<string>
): { room: RoomSnapshot; state: KingsCupState } {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const startRes = store.hostStartGame(roomCode, hostId, 'kings_cup');
    expect(startRes.ok).toBe(true);

    while (true) {
      const snap = store.getSnapshot(roomCode)!;
      if (snap.phase === 'summary') {
        break;
      }
      const gs = snap.gameState as KingsCupState;
      const drawerId = gs.turnPlayerId;
      const drawRes = store.applyGameAction(roomCode, drawerId, {
        gameId: 'kings_cup',
        type: 'draw_card'
      });
      expect(drawRes.ok).toBe(true);
      if (!drawRes.ok) {
        throw new Error(drawRes.message);
      }

      const afterDrawGs = drawRes.room.gameState as KingsCupState;
      if (afterDrawGs.currentCard && targetRanks.has(afterDrawGs.currentCard.rank)) {
        return { room: drawRes.room, state: afterDrawGs };
      }

      const afterResolve = completeCurrentKingsCupTurn(store, roomCode, hostId, otherPlayerId);
      if (afterResolve.phase === 'summary') {
        break;
      }
    }
  }

  throw new Error(`Could not draw target ranks [${Array.from(targetRanks).join(', ')}]`);
}

describe('Validation helpers & room player lifecycle', () => {
  it('validates and normalizes room codes, nicknames, bounded text, avatars, moods, and games', () => {
    expect(normalizeRoomCode('  k7m9p ')).toBe('K7M9P');
    expect(isValidRoomCode('K7M9P')).toBe(true);
    expect(isValidRoomCode('0O1IL')).toBe(false);
    expect(isValidRoomCode('ABC')).toBe(false);

    for (const ch of 'K7M9P') {
      expect(ROOM_CODE_ALPHABET.includes(ch)).toBe(true);
    }

    expect(sanitizeText('  Minh   Béo \n\t  Pro  ', 20)).toBe('Minh Béo Pro');
    expect(sanitizeText('1234567890', 5)).toBe('12345');

    expect(validateNickname('   ')).toEqual(expect.objectContaining({ ok: false }));
    expect(validateNickname(123)).toEqual(expect.objectContaining({ ok: false }));
    expect(validateNickname('A'.repeat(MAX_NICKNAME_LENGTH + 1))).toEqual(
      expect.objectContaining({ ok: false })
    );
    expect(validateNickname('  Vy   Xinh  ')).toEqual({ ok: true, value: 'Vy Xinh' });

    expect(validateBoundedText('   ', MAX_SHOUT_LENGTH, 'Lời nhắn').ok).toBe(false);
    expect(validateBoundedText('x'.repeat(MAX_RULE_LENGTH + 1), MAX_RULE_LENGTH).ok).toBe(false);
    expect(validateBoundedText('x'.repeat(MAX_CUSTOM_PROMPT_LENGTH), MAX_CUSTOM_PROMPT_LENGTH).ok).toBe(true);

    expect(isValidAvatarId('crown')).toBe(true);
    expect(isValidAvatarId('invalid')).toBe(false);
    expect(isValidMoodId(null)).toBe(true);
    expect(isValidMoodId('hyped')).toBe(true);
    expect(isValidMoodId('sleepy')).toBe(false);
    expect(isValidGameId('kings_cup')).toBe(true);
    expect(isValidGameId('poker')).toBe(false);
  });

  it('disambiguates duplicate nicknames safely within 20 characters', () => {
    const { store, roomCode } = setupRoomWithPlayers([
      'An',
      'An',
      'An',
      '12345678901234567890',
      '12345678901234567890'
    ]);

    const snap = store.getSnapshot(roomCode)!;
    const names = snap.players.map((p) => p.nickname);
    expect(names).toEqual([
      'An',
      'An 2',
      'An 3',
      '12345678901234567890',
      '123456789012345678 2'
    ]);
    for (const name of names) {
      expect(name.length).toBeLessThanOrEqual(MAX_NICKNAME_LENGTH);
    }
  });

  it('cleans up turnPlayerId and buddyPair on host kick or player leave without deadlocking', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['Minh', 'Lan', 'Tuấn']);
    const [host, p2, p3] = players;

    const { state } = drawUntilRank(store, roomCode, host.playerId, p2.playerId, new Set(['8']));
    const drawerId = state.currentCard!.drawnByPlayerId;
    const allyId = drawerId === p2.playerId ? p3.playerId : p2.playerId;

    const pickRes = store.applyGameAction(roomCode, drawerId, {
      gameId: 'kings_cup',
      type: 'pick_target',
      targetPlayerId: allyId
    });
    expect(pickRes.ok).toBe(true);
    expect((pickRes.ok && pickRes.room.gameState?.gameId === 'kings_cup' && pickRes.room.gameState.buddyPair) || null).toEqual([
      drawerId,
      allyId
    ]);

    // Kick the ally -> buddyPair must clear
    if (allyId !== host.playerId) {
      const kicked = store.hostKick(roomCode, host.playerId, allyId);
      expect(kicked.ok).toBe(true);
      if (kicked.ok && kicked.room.gameState?.gameId === 'kings_cup') {
        expect(kicked.room.gameState.buddyPair).toBeNull();
      }
    }

    // Also test kicking current turnPlayer when they still owe target/rule input
    const nextRoom = setupRoomWithPlayers(['Host', 'GuestA', 'GuestB']);
    const { state: state2 } = drawUntilRank(
      nextRoom.store,
      nextRoom.roomCode,
      nextRoom.players[0].playerId,
      nextRoom.players[1].playerId,
      new Set(['2', '8', '10', 'J'])
    );

    // Advance or ensure a non-host holds the turn with pending sub-action
    let currentTurnId = state2.turnPlayerId;
    if (currentTurnId === nextRoom.players[0].playerId) {
      // Complete host's turn and let GuestA draw any pending card, or force kick if GuestA has turn
      completeCurrentKingsCupTurn(
        nextRoom.store,
        nextRoom.roomCode,
        nextRoom.players[0].playerId,
        nextRoom.players[1].playerId
      );
      const snapAfter = nextRoom.store.getSnapshot(nextRoom.roomCode)!;
      currentTurnId = (snapAfter.gameState as KingsCupState).turnPlayerId;
      nextRoom.store.applyGameAction(nextRoom.roomCode, currentTurnId, {
        gameId: 'kings_cup',
        type: 'draw_card'
      });
    }

    const leaveSnap = nextRoom.store.leaveRoom(nextRoom.roomCode, currentTurnId)!;
    const gsAfterLeave = leaveSnap.gameState as KingsCupState;
    expect(gsAfterLeave.turnPlayerId).not.toBe(currentTurnId);
    expect(leaveSnap.players.some((p) => p.id === gsAfterLeave.turnPlayerId)).toBe(true);
    expect(gsAfterLeave.requiresTargetPick).toBe(false);
    expect(gsAfterLeave.requiresRuleInput).toBe(false);
  });
});

describe('Game 1: Bài Hoàng Đế (kings_cup)', () => {
  it('contains 52 unique cards, never leaks deck in RoomSnapshot, handles 52nd card deck_empty, and has no countdown timers', () => {
    // 1. Full 52 unique cards in shuffled deck
    const fullDeck = buildShuffledKingsCupDeck();
    expect(fullDeck).toHaveLength(52);
    expect(new Set(fullDeck.map((c) => c.id)).size).toBe(52);

    // 2. RoomStore gameplay never leaks deck, never repeats drawn cards, and has no countdown timers
    const { store, roomCode, players } = setupRoomWithPlayers(['Host', 'Khách']);
    const hostId = players[0].playerId;
    const guestId = players[1].playerId;

    const start = store.hostStartGame(roomCode, hostId, 'kings_cup');
    expect(start.ok).toBe(true);
    if (!start.ok) throw new Error(start.message);

    expect('kingsCupDeck' in (start.room.gameState as object)).toBe(false);
    expect(hasNoCountdownTimerFields(start.room)).toBe(true);

    const drawnIds = new Set<string>();
    while (true) {
      const snap = store.getSnapshot(roomCode)!;
      if (snap.phase === 'summary') break;
      const gs = snap.gameState as KingsCupState;
      const res = store.applyGameAction(roomCode, gs.turnPlayerId, {
        gameId: 'kings_cup',
        type: 'draw_card'
      });
      expect(res.ok).toBe(true);
      if (!res.ok) throw new Error(res.message);

      const nextGs = res.room.gameState as KingsCupState;
      expect(nextGs.currentCard).not.toBeNull();
      expect(drawnIds.has(nextGs.currentCard!.id)).toBe(false);
      drawnIds.add(nextGs.currentCard!.id);
      expect(nextGs.deckRemaining).toBe(52 - drawnIds.size);
      expect(hasNoCountdownTimerFields(res.room)).toBe(true);

      const resolved = completeCurrentKingsCupTurn(store, roomCode, hostId, guestId);
      if (resolved.phase === 'summary') {
        break;
      }
    }
    expect(drawnIds.size).toBeGreaterThanOrEqual(4);

    // 3. Deterministic 52nd-card deck_empty -> awaitingResolution -> summary
    const mockPlayers = [
      {
        id: 'p1',
        nickname: 'Host',
        avatarId: 'crown' as const,
        isHost: true,
        connected: true,
        joinedAt: 1,
        sips: 0,
        mood: null
      },
      {
        id: 'p2',
        nickname: 'Guest',
        avatarId: 'beer' as const,
        isHost: false,
        connected: true,
        joinedAt: 2,
        sips: 0,
        mood: null
      }
    ];
    const privateState = createEmptyPrivateState();
    const roomData: RoomStateData = {
      code: 'K7M9P',
      createdAt: 1,
      phase: 'playing',
      players: mockPlayers,
      activeGameId: 'kings_cup',
      gameState: null,
      feed: [],
      stateVersion: 1
    };
    const kcState = initKingsCupState(roomData, privateState);
    kcState.drawnCount = 51;
    kcState.deckRemaining = 1;
    kcState.kingsCupCount = 3;
    privateState.kingsCupDeck = [{ id: 'A-S', rank: 'A', suit: 'S' }];
    roomData.gameState = kcState;

    const ctx = {
      addFeed: () => {},
      awardGameSips: () => {},
      getNextTurnPlayerId: () => 'p2',
      createId: (prefix: string) => `${prefix}-1`
    };

    const draw52 = handleKingsCupAction(
      roomData,
      kcState,
      privateState,
      mockPlayers[0],
      { gameId: 'kings_cup', type: 'draw_card' },
      ctx
    );
    expect(draw52.ok).toBe(true);
    expect(kcState.deckRemaining).toBe(0);
    expect(kcState.drawnCount).toBe(52);
    expect(kcState.gameOverReason).toBe('deck_empty');
    expect(kcState.awaitingResolution).toBe(true);
    expect(roomData.phase).toBe('playing');

    const resolve52 = handleKingsCupAction(
      roomData,
      kcState,
      privateState,
      mockPlayers[0],
      { gameId: 'kings_cup', type: 'resolve_turn' },
      ctx
    );
    expect(resolve52.ok).toBe(true);
    expect(roomData.phase).toBe('summary');
  });

  it('enforces Rank 2 & 8 pick_target rules (self disallowed with >1 player, solo safe)', () => {
    const multi = setupRoomWithPlayers(['Minh', 'Lan']);
    const [host, guest] = multi.players;

    const { state } = drawUntilRank(
      multi.store,
      multi.roomCode,
      host.playerId,
      guest.playerId,
      new Set(['2'])
    );
    const drawerId = state.currentCard!.drawnByPlayerId;
    const otherId = drawerId === host.playerId ? guest.playerId : host.playerId;

    // Self-target rejected
    const selfPick = multi.store.applyGameAction(multi.roomCode, drawerId, {
      gameId: 'kings_cup',
      type: 'pick_target',
      targetPlayerId: drawerId
    });
    expect(selfPick.ok).toBe(false);

    // Resolve blocked while requiresTargetPick is true
    const blockedResolve = multi.store.applyGameAction(multi.roomCode, drawerId, {
      gameId: 'kings_cup',
      type: 'resolve_turn'
    });
    expect(blockedResolve.ok).toBe(false);

    // Valid target gets +2 sips
    const beforeSips = multi.store.getSnapshot(multi.roomCode)!.players.find((p) => p.id === otherId)!.sips;
    const validPick = multi.store.applyGameAction(multi.roomCode, drawerId, {
      gameId: 'kings_cup',
      type: 'pick_target',
      targetPlayerId: otherId
    });
    expect(validPick.ok).toBe(true);
    if (validPick.ok) {
      const afterSips = validPick.room.players.find((p) => p.id === otherId)!.sips;
      expect(afterSips).toBe(beforeSips + 2);
      expect((validPick.room.gameState as KingsCupState).requiresTargetPick).toBe(false);
    }

    // Solo player: Rank 2 or 8 must not require target pick
    const solo = setupRoomWithPlayers(['SoloHost']);
    const soloId = solo.players[0].playerId;
    const soloHit = drawUntilRank(solo.store, solo.roomCode, soloId, soloId, new Set(['2', '8']));
    expect(soloHit.state.requiresTargetPick).toBe(false);
  });

  it('applies Rank 3 immediate +1 sip, Rank 10/J add_rule, and Rank 5 3-2-1 reflex auto-finalize & early resolve', async () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['A', 'B', 'C'], 10);
    const [p1, p2, p3] = players;

    // Rank 3 immediate +1 sip on draw
    store.hostStartGame(roomCode, p1.playerId, 'kings_cup');
    let hit3 = false;
    for (let i = 0; i < 6 && !hit3; i += 1) {
      store.hostStartGame(roomCode, p1.playerId, 'kings_cup');
      while (true) {
        const snap = store.getSnapshot(roomCode)!;
        if (snap.phase === 'summary') break;
        const gs = snap.gameState as KingsCupState;
        const drawerId = gs.turnPlayerId;
        const before = snap.players.find((p) => p.id === drawerId)!.sips;
        const res = store.applyGameAction(roomCode, drawerId, {
          gameId: 'kings_cup',
          type: 'draw_card'
        });
        expect(res.ok).toBe(true);
        if (!res.ok) break;
        const afterGs = res.room.gameState as KingsCupState;
        if (afterGs.currentCard?.rank === '3') {
          const after = res.room.players.find((p) => p.id === drawerId)!.sips;
          expect(after).toBe(before + 1);
          hit3 = true;
          break;
        }
        const resolved = completeCurrentKingsCupTurn(store, roomCode, p1.playerId, p2.playerId);
        if (resolved.phase === 'summary') break;
      }
    }
    expect(hit3).toBe(true);

    // Rank 10 / J add_rule
    const ruleHit = drawUntilRank(store, roomCode, p1.playerId, p2.playerId, new Set(['10', 'J']));
    expect(ruleHit.state.requiresRuleInput).toBe(true);
    const ruleActor = ruleHit.state.currentCard!.drawnByPlayerId;
    expect(
      store.applyGameAction(roomCode, ruleActor, { gameId: 'kings_cup', type: 'resolve_turn' }).ok
    ).toBe(false);
    const addRuleRes = store.applyGameAction(roomCode, ruleActor, {
      gameId: 'kings_cup',
      type: 'add_rule',
      ruleText: 'Cấm nói chữ không'
    });
    expect(addRuleRes.ok).toBe(true);
    if (addRuleRes.ok) {
      const gs = addRuleRes.room.gameState as KingsCupState;
      expect(gs.requiresRuleInput).toBe(false);
      expect(gs.customRules.map((r) => r.text)).toContain('Cấm nói chữ không');
    }

    const waitForReflexGo = async () => {
      for (let t = 0; t < 40; t += 1) {
        const cur = store.getSnapshot(roomCode)!.gameState as KingsCupState;
        if (cur.reflexRound?.stage === 'go' && cur.reflexRound.active) {
          return;
        }
        await new Promise((r) => setTimeout(r, 12));
      }
      throw new Error('Reflex round did not reach stage=go in time');
    };

    // Rank 5 reflex: ready -> start_reflex -> arming (3-2-1) -> go -> tap_reflex -> done
    const reflexHit = drawUntilRank(store, roomCode, p1.playerId, p2.playerId, new Set(['5']));
    expect(reflexHit.state.reflexRound?.stage).toBe('ready');
    expect(reflexHit.state.reflexRound?.active).toBe(false);
    // Tap before start_reflex is rejected
    expect(
      store.applyGameAction(roomCode, p1.playerId, { gameId: 'kings_cup', type: 'tap_reflex' }).ok
    ).toBe(false);

    const startReflex = store.applyGameAction(roomCode, reflexHit.state.turnPlayerId, {
      gameId: 'kings_cup',
      type: 'start_reflex'
    });
    expect(startReflex.ok).toBe(true);
    if (startReflex.ok) {
      expect((startReflex.room.gameState as KingsCupState).reflexRound?.stage).toBe('arming');
    }
    await waitForReflexGo();

    const beforeP3 = store.getSnapshot(roomCode)!.players.find((p) => p.id === p3.playerId)!.sips;

    expect(store.applyGameAction(roomCode, p1.playerId, { gameId: 'kings_cup', type: 'tap_reflex' }).ok).toBe(true);
    // Duplicate tap is a no-op (changed: false)
    const dupTap = store.applyGameAction(roomCode, p1.playerId, { gameId: 'kings_cup', type: 'tap_reflex' });
    expect(dupTap.ok).toBe(true);
    if (dupTap.ok) expect(dupTap.changed).toBe(false);

    expect(store.applyGameAction(roomCode, p2.playerId, { gameId: 'kings_cup', type: 'tap_reflex' }).ok).toBe(true);
    const lastTap = store.applyGameAction(roomCode, p3.playerId, { gameId: 'kings_cup', type: 'tap_reflex' });
    expect(lastTap.ok).toBe(true);
    if (lastTap.ok) {
      const gs = lastTap.room.gameState as KingsCupState;
      expect(gs.reflexRound?.stage).toBe('done');
      expect(gs.reflexRound?.active).toBe(false);
      expect(gs.reflexRound?.loserId).toBe(p3.playerId);
      expect(lastTap.room.players.find((p) => p.id === p3.playerId)!.sips).toBe(beforeP3 + 1);
    }

    // Rank 5 early resolve_turn picks first untapped connected player once in 'go'
    const reflexHit2 = drawUntilRank(store, roomCode, p1.playerId, p2.playerId, new Set(['5']));
    const gs2 = reflexHit2.state;
    expect(
      store.applyGameAction(roomCode, gs2.turnPlayerId, {
        gameId: 'kings_cup',
        type: 'start_reflex'
      }).ok
    ).toBe(true);
    await waitForReflexGo();

    const beforeP2 = store.getSnapshot(roomCode)!.players.find((p) => p.id === p2.playerId)!.sips;
    store.applyGameAction(roomCode, p1.playerId, { gameId: 'kings_cup', type: 'tap_reflex' });
    const earlyResolve = store.applyGameAction(roomCode, gs2.turnPlayerId, {
      gameId: 'kings_cup',
      type: 'resolve_turn'
    });
    expect(earlyResolve.ok).toBe(true);
    if (earlyResolve.ok) {
      expect(earlyResolve.room.players.find((p) => p.id === p2.playerId)!.sips).toBe(beforeP2 + 1);
    }
  });

  it('overwrites buddyPair on new Rank 8, mirrors game sips once, and does NOT mirror party:add_sip', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['P1', 'P2', 'P3']);
    const [p1, p2, p3] = players;

    const first8 = drawUntilRank(store, roomCode, p1.playerId, p2.playerId, new Set(['8']));
    const d1 = first8.state.currentCard!.drawnByPlayerId;
    const target1 = d1 === p1.playerId ? p2.playerId : p1.playerId;
    store.applyGameAction(roomCode, d1, {
      gameId: 'kings_cup',
      type: 'pick_target',
      targetPlayerId: target1
    });
    expect((store.getSnapshot(roomCode)!.gameState as KingsCupState).buddyPair).toEqual([d1, target1]);

    // Manual party:add_sip must NOT mirror to buddy
    const buddyBeforeManual = store.getSnapshot(roomCode)!.players.find((p) => p.id === target1)!.sips;
    store.partyAddSip(roomCode, d1, 1);
    const buddyAfterManual = store.getSnapshot(roomCode)!.players.find((p) => p.id === target1)!.sips;
    expect(buddyAfterManual).toBe(buddyBeforeManual);

    // Complete turns in the SAME game until another 8 or a 2/3 appears to verify overwrite & game mirror
    let verifiedMirror = false;
    let verifiedOverwrite = false;

    for (let guard = 0; guard < 52; guard += 1) {
      const snap = store.getSnapshot(roomCode)!;
      if (snap.phase === 'summary') break;
      const gs = snap.gameState as KingsCupState;
      const resolved = completeCurrentKingsCupTurn(store, roomCode, p1.playerId, p2.playerId);
      if (resolved.phase === 'summary') break;

      const curSnap = store.getSnapshot(roomCode)!;
      const curGs = curSnap.gameState as KingsCupState;
      const drawerId = curGs.turnPlayerId;
      const prevPair = curGs.buddyPair;
      const beforeMap = new Map(curSnap.players.map((p) => [p.id, p.sips]));

      const draw = store.applyGameAction(roomCode, drawerId, {
        gameId: 'kings_cup',
        type: 'draw_card'
      });
      if (!draw.ok) break;
      const afterGs = draw.room.gameState as KingsCupState;
      const rank = afterGs.currentCard?.rank;

      if (rank === '8') {
        const newTarget = drawerId === p3.playerId ? p1.playerId : p3.playerId;
        const pick = store.applyGameAction(roomCode, drawerId, {
          gameId: 'kings_cup',
          type: 'pick_target',
          targetPlayerId: newTarget
        });
        expect(pick.ok).toBe(true);
        if (pick.ok) {
          expect((pick.room.gameState as KingsCupState).buddyPair).toEqual([drawerId, newTarget]);
          verifiedOverwrite = true;
        }
      } else if (rank === '3' && prevPair && prevPair.includes(drawerId)) {
        const partnerId = prevPair[0] === drawerId ? prevPair[1] : prevPair[0];
        expect(draw.room.players.find((p) => p.id === drawerId)!.sips).toBe(beforeMap.get(drawerId)! + 1);
        expect(draw.room.players.find((p) => p.id === partnerId)!.sips).toBe(beforeMap.get(partnerId)! + 1);
        verifiedMirror = true;
      } else if (rank === '2' && prevPair) {
        const chosen = drawerId === prevPair[0] ? prevPair[1] : prevPair[0];
        const partnerId = prevPair[0] === chosen ? prevPair[1] : prevPair[0];
        const beforeChosen = draw.room.players.find((p) => p.id === chosen)!.sips;
        const beforePartner = draw.room.players.find((p) => p.id === partnerId)!.sips;
        const pick = store.applyGameAction(roomCode, drawerId, {
          gameId: 'kings_cup',
          type: 'pick_target',
          targetPlayerId: chosen
        });
        if (pick.ok) {
          expect(pick.room.players.find((p) => p.id === chosen)!.sips).toBe(beforeChosen + 2);
          expect(pick.room.players.find((p) => p.id === partnerId)!.sips).toBe(beforePartner + 1);
          verifiedMirror = true;
        }
      }

      if (verifiedMirror && verifiedOverwrite) break;
    }

    // Also test Rank 2 mirror deterministically via switch/draw if needed, or at least verify one occurred
    expect(verifiedMirror || verifiedOverwrite).toBe(true);
  });

  it('awards +3 sips on 4th King, continues full 52-card deck until deck_empty, and supports reshuffle_deck', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['Host', 'Guest']);
    const hostId = players[0].playerId;
    const guestId = players[1].playerId;

    store.hostStartGame(roomCode, hostId, 'kings_cup');
    let sawFourthKing = false;
    let reachedDeckEmpty = false;

    for (let cardIdx = 0; cardIdx < 52; cardIdx += 1) {
      const snap = store.getSnapshot(roomCode)!;
      const gs = snap.gameState as KingsCupState;
      const drawerId = gs.turnPlayerId;
      const beforeSips = snap.players.find((p) => p.id === drawerId)!.sips;

      const draw = store.applyGameAction(roomCode, drawerId, {
        gameId: 'kings_cup',
        type: 'draw_card'
      });
      expect(draw.ok).toBe(true);
      if (!draw.ok) break;

      const nextGs = draw.room.gameState as KingsCupState;
      if (nextGs.currentCard?.rank === 'K' && nextGs.kingsCupCount === 4) {
        sawFourthKing = true;
        expect(nextGs.fourthKingTriggered).toBe(true);
        expect(draw.room.players.find((p) => p.id === drawerId)!.sips).toBe(beforeSips + 3);
        if (nextGs.deckRemaining > 0) {
          expect(nextGs.gameOverReason).toBeNull();
        }
      }

      if (nextGs.deckRemaining === 0) {
        expect(nextGs.drawnCount).toBe(52);
        expect(nextGs.gameOverReason).toBe('deck_empty');
        expect(draw.room.phase).toBe('playing');
        reachedDeckEmpty = true;

        // Complete any sub-action on the 52nd card first
        if (nextGs.requiresTargetPick) {
          const targetId = drawerId === hostId ? guestId : hostId;
          expect(
            store.applyGameAction(roomCode, drawerId, {
              gameId: 'kings_cup',
              type: 'pick_target',
              targetPlayerId: targetId
            }).ok
          ).toBe(true);
        }
        if (nextGs.requiresRuleInput) {
          expect(
            store.applyGameAction(roomCode, drawerId, {
              gameId: 'kings_cup',
              type: 'add_rule',
              ruleText: 'luật cuối'
            }).ok
          ).toBe(true);
        }

        // Reshuffle restores 52 cards & keeps pinned customRules
        const reshuffled = store.applyGameAction(roomCode, drawerId, {
          gameId: 'kings_cup',
          type: 'reshuffle_deck'
        });
        expect(reshuffled.ok).toBe(true);
        if (reshuffled.ok) {
          const rGs = reshuffled.room.gameState as KingsCupState;
          expect(rGs.deckRemaining).toBe(52);
          expect(rGs.drawnCount).toBe(0);
          expect(rGs.kingsCupCount).toBe(0);
          expect(rGs.fourthKingTriggered).toBe(false);
          expect(rGs.gameOverReason).toBeNull();
          expect(reshuffled.room.phase).toBe('playing');
        }
        break;
      }

      completeCurrentKingsCupTurn(store, roomCode, hostId, guestId);
    }

    expect(sawFourthKing).toBe(true);
    expect(reachedDeckEmpty).toBe(true);
  });
});

describe('Game 2: Thật Hay Thách (truth_or_dare)', () => {
  it('filters by chill/spicy intensity, draws non-repeating prompts, and handles completed/drank_penalty', () => {
    expect(TRUTH_OR_DARE_DECK.length).toBeGreaterThanOrEqual(40);
    const { store, roomCode, players } = setupRoomWithPlayers(['Minh', 'Vy']);
    const [host, guest] = players;

    const start = store.hostStartGame(roomCode, host.playerId, 'truth_or_dare', {
      intensity: 'chill'
    });
    expect(start.ok).toBe(true);
    if (!start.ok) throw new Error(start.message);
    expect(hasNoCountdownTimerFields(start.room)).toBe(true);

    // Draw all 12 chill truth prompts without repeats
    const seenChillTruth = new Set<string>();
    const chillTruthCount = TRUTH_OR_DARE_DECK.filter(
      (p) => p.type === 'truth' && p.intensity === 'chill'
    ).length;

    for (let i = 0; i < chillTruthCount; i += 1) {
      const snap = store.getSnapshot(roomCode)!;
      const gs = snap.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>;
      const actorId = gs.turnPlayerId;
      const choose = store.applyGameAction(roomCode, actorId, {
        gameId: 'truth_or_dare',
        type: 'choose_mode',
        mode: 'truth'
      });
      expect(choose.ok).toBe(true);
      if (!choose.ok) throw new Error(choose.message);

      const prompt = (choose.room.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>)
        .currentPrompt!;
      expect(prompt.type).toBe('truth');
      expect(prompt.intensity).toBe('chill');
      expect(seenChillTruth.has(prompt.id)).toBe(false);
      seenChillTruth.add(prompt.id);

      const res = store.applyGameAction(roomCode, actorId, {
        gameId: 'truth_or_dare',
        type: 'resolve',
        outcome: 'completed'
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        const nextGs = res.room.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>;
        expect(nextGs.lastOutcome).toBe('completed');
        expect(nextGs.currentPrompt).toBeNull();
        expect(nextGs.turnPlayerId).not.toBe(actorId);
      }
    }

    // Non-host cannot switch intensity; host can switch to spicy
    expect(
      store.applyGameAction(roomCode, guest.playerId, {
        gameId: 'truth_or_dare',
        type: 'set_intensity',
        intensity: 'spicy'
      }).ok
    ).toBe(false);

    const spicySet = store.applyGameAction(roomCode, host.playerId, {
      gameId: 'truth_or_dare',
      type: 'set_intensity',
      intensity: 'spicy'
    });
    expect(spicySet.ok).toBe(true);

    const turnId = (store.getSnapshot(roomCode)!.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>)
      .turnPlayerId;
    const chooseSpicy = store.applyGameAction(roomCode, turnId, {
      gameId: 'truth_or_dare',
      type: 'choose_mode',
      mode: 'dare'
    });
    expect(chooseSpicy.ok).toBe(true);
    if (chooseSpicy.ok) {
      const prompt = (chooseSpicy.room.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>)
        .currentPrompt!;
      expect(prompt.type).toBe('dare');
      expect(prompt.intensity).toBe('spicy');
    }

    const beforeSips = store.getSnapshot(roomCode)!.players.find((p) => p.id === turnId)!.sips;
    const penaltyRes = store.applyGameAction(roomCode, turnId, {
      gameId: 'truth_or_dare',
      type: 'resolve',
      outcome: 'drank_penalty'
    });
    expect(penaltyRes.ok).toBe(true);
    if (penaltyRes.ok) {
      const afterSips = penaltyRes.room.players.find((p) => p.id === turnId)!.sips;
      expect(afterSips).toBe(beforeSips + 2);
      const gs = penaltyRes.room.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>;
      expect(gs.lastOutcome).toBe('drank_penalty');
      expect(gs.round).toBe(chillTruthCount + 2);
    }
  });
});

describe('Game 3: Ai Là Người...? (most_likely)', () => {
  it('hides votes pre-reveal, clears votes on custom prompt, handles ties and 0-vote reveals', () => {
    expect(MOST_LIKELY_DECK.length).toBeGreaterThanOrEqual(30);
    const { store, roomCode, players } = setupRoomWithPlayers(['An', 'Bình', 'Châu', 'Dũng']);
    const [p1, p2, p3, p4] = players;

    const start = store.hostStartGame(roomCode, p1.playerId, 'most_likely');
    expect(start.ok).toBe(true);
    if (!start.ok) throw new Error(start.message);
    expect(hasNoCountdownTimerFields(start.room)).toBe(true);

    // 0-vote reveal works cleanly
    const zeroReveal = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'most_likely',
      type: 'reveal_votes'
    });
    expect(zeroReveal.ok).toBe(true);
    if (zeroReveal.ok) {
      const gs = zeroReveal.room.gameState as Extract<GameState, { gameId: 'most_likely' }>;
      expect(gs.revealed).toBe(true);
      expect(gs.revealedVotes).toEqual({});
      expect(gs.winnerIds).toEqual([]);
      expect(zeroReveal.room.players.every((p) => p.sips === 0)).toBe(true);
    }

    // Reject cast_vote and set_custom_prompt after reveal
    expect(
      store.applyGameAction(roomCode, p2.playerId, {
        gameId: 'most_likely',
        type: 'cast_vote',
        targetPlayerId: p3.playerId
      }).ok
    ).toBe(false);
    expect(
      store.applyGameAction(roomCode, p1.playerId, {
        gameId: 'most_likely',
        type: 'set_custom_prompt',
        text: 'Ai trễ hẹn?'
      }).ok
    ).toBe(false);

    // Advance to next prompt (turn rotates from p1 to p2)
    const nextRes = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'most_likely',
      type: 'next_prompt'
    });
    expect(nextRes.ok).toBe(true);
    if (nextRes.ok) {
      const gs = nextRes.room.gameState as Extract<GameState, { gameId: 'most_likely' }>;
      expect(gs.round).toBe(2);
      expect(gs.turnPlayerId).toBe(p2.playerId);
      expect(gs.revealed).toBe(false);
      expect(gs.revealedVotes).toBeNull();
    }

    // Cast votes before custom prompt -> votes remain hidden
    const v1 = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'most_likely',
      type: 'cast_vote',
      targetPlayerId: p4.playerId
    });
    expect(v1.ok).toBe(true);
    if (v1.ok) {
      const gs = v1.room.gameState as Extract<GameState, { gameId: 'most_likely' }>;
      expect(gs.votedPlayerIds).toEqual([p1.playerId]);
      expect(gs.revealedVotes).toBeNull();
    }

    // Custom prompt pre-reveal clears pending votes
    const customRes = store.applyGameAction(roomCode, p2.playerId, {
      gameId: 'most_likely',
      type: 'set_custom_prompt',
      text: 'Ai hay quên ví nhất?'
    });
    expect(customRes.ok).toBe(true);
    if (customRes.ok) {
      const gs = customRes.room.gameState as Extract<GameState, { gameId: 'most_likely' }>;
      expect(gs.currentPrompt.isCustom).toBe(true);
      expect(gs.currentPrompt.text).toBe('Ai hay quên ví nhất?');
      expect(gs.votedPlayerIds).toEqual([]);
      expect(gs.revealedVotes).toBeNull();
    }

    // Tie scenario: 2 votes for p2, 2 votes for p3
    store.applyGameAction(roomCode, p1.playerId, { gameId: 'most_likely', type: 'cast_vote', targetPlayerId: p2.playerId });
    store.applyGameAction(roomCode, p2.playerId, { gameId: 'most_likely', type: 'cast_vote', targetPlayerId: p2.playerId });
    store.applyGameAction(roomCode, p3.playerId, { gameId: 'most_likely', type: 'cast_vote', targetPlayerId: p3.playerId });
    store.applyGameAction(roomCode, p4.playerId, { gameId: 'most_likely', type: 'cast_vote', targetPlayerId: p3.playerId });

    const tieReveal = store.applyGameAction(roomCode, p2.playerId, {
      gameId: 'most_likely',
      type: 'reveal_votes'
    });
    expect(tieReveal.ok).toBe(true);
    if (tieReveal.ok) {
      const gs = tieReveal.room.gameState as Extract<GameState, { gameId: 'most_likely' }>;
      expect(gs.winnerIds).toEqual([p2.playerId, p3.playerId]);
      expect(tieReveal.room.players.find((p) => p.id === p2.playerId)!.sips).toBe(1);
      expect(tieReveal.room.players.find((p) => p.id === p3.playerId)!.sips).toBe(1);
      expect(tieReveal.room.players.find((p) => p.id === p1.playerId)!.sips).toBe(0);
    }
  });
});

describe('Game 4: Tôi Chưa Từng... (never_have_i_ever)', () => {
  it('keeps respond idempotent on repeat and toggles drank/safe cleanly before next_prompt clears responses', () => {
    expect(NEVER_HAVE_I_EVER_DECK.length).toBeGreaterThanOrEqual(30);
    const { store, roomCode, players } = setupRoomWithPlayers(['Lan', 'Huy']);
    const [p1, p2] = players;

    const start = store.hostStartGame(roomCode, p1.playerId, 'never_have_i_ever');
    expect(start.ok).toBe(true);
    if (!start.ok) throw new Error(start.message);
    expect(hasNoCountdownTimerFields(start.room)).toBe(true);

    // drank -> drank (no double sip)
    const r1 = store.applyGameAction(roomCode, p2.playerId, {
      gameId: 'never_have_i_ever',
      type: 'respond',
      choice: 'drank'
    });
    expect(r1.ok).toBe(true);
    if (r1.ok) {
      expect(r1.room.players.find((p) => p.id === p2.playerId)!.sips).toBe(1);
    }

    const r1Dup = store.applyGameAction(roomCode, p2.playerId, {
      gameId: 'never_have_i_ever',
      type: 'respond',
      choice: 'drank'
    });
    expect(r1Dup.ok).toBe(true);
    if (r1Dup.ok) {
      expect(r1Dup.changed).toBe(false);
      expect(r1Dup.room.players.find((p) => p.id === p2.playerId)!.sips).toBe(1);
    }

    // drank -> safe (decrements back to 0)
    const r2 = store.applyGameAction(roomCode, p2.playerId, {
      gameId: 'never_have_i_ever',
      type: 'respond',
      choice: 'safe'
    });
    expect(r2.ok).toBe(true);
    if (r2.ok) {
      expect(r2.room.players.find((p) => p.id === p2.playerId)!.sips).toBe(0);
    }

    // safe -> drank (increments to 1)
    const r3 = store.applyGameAction(roomCode, p2.playerId, {
      gameId: 'never_have_i_ever',
      type: 'respond',
      choice: 'drank'
    });
    expect(r3.ok).toBe(true);
    if (r3.ok) {
      expect(r3.room.players.find((p) => p.id === p2.playerId)!.sips).toBe(1);
    }

    // next_prompt clears responsesByPlayerId and rotates turn
    const firstPromptId = (store.getSnapshot(roomCode)!.gameState as Extract<
      GameState,
      { gameId: 'never_have_i_ever' }
    >).currentPrompt.id;

    const next = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'never_have_i_ever',
      type: 'next_prompt'
    });
    expect(next.ok).toBe(true);
    if (next.ok) {
      const gs = next.room.gameState as Extract<GameState, { gameId: 'never_have_i_ever' }>;
      expect(gs.round).toBe(2);
      expect(gs.turnPlayerId).toBe(p2.playerId);
      expect(gs.responsesByPlayerId).toEqual({});
      expect(gs.currentPrompt.id).not.toBe(firstPromptId);
    }
  });
});

describe('Gate 2 regression guards: unknown actions, invalid inputs, and player-drop cleanup', () => {
  it('returns INVALID_ACTION without throwing for unknown game:action types across all 4 games', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['Host', 'Guest']);
    const hostId = players[0].playerId;
    const gameIds = [
      'kings_cup',
      'truth_or_dare',
      'most_likely',
      'never_have_i_ever',
      'undercover_spy',
      'deep_talk'
    ] as const;

    for (const gameId of gameIds) {
      expect(store.hostStartGame(roomCode, hostId, gameId).ok).toBe(true);
      const res = store.applyGameAction(
        roomCode,
        hostId,
        { gameId, type: 'nonexistent_action' } as unknown as GameAction
      );
      expect(res).toEqual(
        expect.objectContaining({
          ok: false,
          code: 'INVALID_ACTION'
        })
      );
    }
  });

  it('returns INVALID_ACTION without throwing for invalid truth_or_dare mode, outcome, and intensity', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['Host', 'Guest']);
    const hostId = players[0].playerId;

    expect(store.hostStartGame(roomCode, hostId, 'truth_or_dare').ok).toBe(true);

    const badIntensity = store.applyGameAction(
      roomCode,
      hostId,
      { gameId: 'truth_or_dare', type: 'set_intensity', intensity: 'extreme' } as unknown as GameAction
    );
    expect(badIntensity).toEqual(expect.objectContaining({ ok: false, code: 'INVALID_ACTION' }));

    const badMode = store.applyGameAction(
      roomCode,
      hostId,
      { gameId: 'truth_or_dare', type: 'choose_mode', mode: 'invalid_mode' } as unknown as GameAction
    );
    expect(badMode).toEqual(expect.objectContaining({ ok: false, code: 'INVALID_ACTION' }));

    // Draw valid prompt first, then send invalid outcome
    expect(
      store.applyGameAction(roomCode, hostId, {
        gameId: 'truth_or_dare',
        type: 'choose_mode',
        mode: 'truth'
      }).ok
    ).toBe(true);

    const badOutcome = store.applyGameAction(
      roomCode,
      hostId,
      { gameId: 'truth_or_dare', type: 'resolve', outcome: 'skipped_forever' } as unknown as GameAction
    );
    expect(badOutcome).toEqual(expect.objectContaining({ ok: false, code: 'INVALID_ACTION' }));
  });

  it('clears requiresTargetPick when 2nd player leaves Rank 2/8 and resets empty room to lobby', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['Host', 'Guest']);
    const [host, guest] = players;

    // Draw until a Rank 2 or 8 sets requiresTargetPick = true
    const { state } = drawUntilRank(
      store,
      roomCode,
      host.playerId,
      guest.playerId,
      new Set(['2', '8'])
    );
    expect(state.requiresTargetPick).toBe(true);
    const drawerId = state.currentCard!.drawnByPlayerId;
    const nonDrawerId = drawerId === host.playerId ? guest.playerId : host.playerId;

    // Non-drawer leaves (or is kicked) leaving 1 player -> requiresTargetPick must clear cleanly
    const afterFirstLeave =
      nonDrawerId === guest.playerId
        ? (() => {
            const k = store.hostKick(roomCode, host.playerId, guest.playerId);
            expect(k.ok).toBe(true);
            return k.ok ? k.room : null;
          })()
        : store.leaveRoom(roomCode, nonDrawerId);

    expect(afterFirstLeave).not.toBeNull();
    expect(afterFirstLeave!.players).toHaveLength(1);
    const gsAfterOneLeft = afterFirstLeave!.gameState as KingsCupState;
    expect(gsAfterOneLeft.requiresTargetPick).toBe(false);

    // Remaining solo drawer can now resolve_turn without deadlock
    const remainingId = afterFirstLeave!.players[0].id;
    expect(
      store.applyGameAction(roomCode, remainingId, {
        gameId: 'kings_cup',
        type: 'resolve_turn'
      }).ok
    ).toBe(true);

    // When the last player leaves an active game, room resets to lobby with null gameState
    const afterLastLeave = store.leaveRoom(roomCode, remainingId)!;
    expect(afterLastLeave.players).toHaveLength(0);
    expect(afterLastLeave.phase).toBe('lobby');
    expect(afterLastLeave.activeGameId).toBeNull();
    expect(afterLastLeave.gameState).toBeNull();
  });
});

describe('Smart prompt & rule formatting (shared/formatting.ts)', () => {
  it('auto-formats short words/phrases across all 4 games without duplicating existing prefixes', () => {
    expect(formatKingsCupForbiddenWord('không')).toBe(
      'Cấm nói từ "không" — ai lỡ miệng uống 1 ngụm!'
    );
    expect(formatKingsCupForbiddenWord('"tao"')).toBe(
      'Cấm nói từ "tao" — ai lỡ miệng uống 1 ngụm!'
    );
    expect(formatKingsCupForbiddenWord('Cấm nói chữ không')).toBe('Cấm nói chữ không');

    expect(formatKingsCupHouseRule('uống bằng tay trái')).toBe(
      'Luật bàn: Uống bằng tay trái — vi phạm uống 1 ngụm!'
    );
    expect(formatKingsCupHouseRule('Cấm chạm mặt')).toBe('Cấm chạm mặt');

    expect(formatMostLikelyPrompt('hay trễ hẹn nhất hội')).toBe(
      'Ai là người hay trễ hẹn nhất hội?'
    );
    expect(formatMostLikelyPrompt('Ai hay ngủ gục nhất')).toBe('Ai hay ngủ gục nhất?');

    expect(formatNeverHaveIEverPrompt('trốn kèo bằng lý do đau bụng')).toBe(
      'Tôi chưa từng trốn kèo bằng lý do đau bụng.'
    );
    expect(formatNeverHaveIEverPrompt('Tôi chưa từng say xỉn')).toBe(
      'Tôi chưa từng say xỉn.'
    );

    expect(formatTruthOrDarePrompt('bí mật lớn nhất của bạn', 'truth')).toBe(
      'Bí mật lớn nhất của bạn?'
    );
    expect(formatTruthOrDarePrompt('hát một đoạn bolero', 'dare')).toBe(
      'Hát một đoạn bolero.'
    );

    // Enforces length bounds
    const longInput = 'a'.repeat(200);
    expect(formatKingsCupForbiddenWord(longInput).length).toBeLessThanOrEqual(MAX_RULE_LENGTH);
    expect(formatKingsCupHouseRule(longInput).length).toBeLessThanOrEqual(MAX_RULE_LENGTH);
    expect(formatMostLikelyPrompt(longInput).length).toBeLessThanOrEqual(MAX_CUSTOM_PROMPT_LENGTH);
    expect(formatNeverHaveIEverPrompt(longInput).length).toBeLessThanOrEqual(MAX_CUSTOM_PROMPT_LENGTH);
    expect(formatTruthOrDarePrompt(longInput, 'truth').length).toBeLessThanOrEqual(MAX_CUSTOM_PROMPT_LENGTH);
    expect(formatTruthOrDarePrompt(longInput, 'dare').length).toBeLessThanOrEqual(MAX_CUSTOM_PROMPT_LENGTH);
  });

  it('supports Kings Cup J/10 formatting, remove_rule authorization, and Rank 9 Nối Chữ without starterWord', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['Host', 'GuestA', 'GuestB']);
    const [host, guestA, guestB] = players;

    const jHit = drawUntilRank(store, roomCode, host.playerId, guestA.playerId, new Set(['J']));
    const jDrawerId = jHit.state.currentCard!.drawnByPlayerId;
    const addForbidden = store.applyGameAction(roomCode, jDrawerId, {
      gameId: 'kings_cup',
      type: 'add_rule',
      ruleText: 'say'
    });
    expect(addForbidden.ok).toBe(true);
    if (!addForbidden.ok) throw new Error(addForbidden.message);

    const gsAfterJ = addForbidden.room.gameState as KingsCupState;
    const addedJRule = gsAfterJ.customRules[gsAfterJ.customRules.length - 1];
    expect(addedJRule.kind).toBe('forbidden_word');
    expect(addedJRule.text).toBe('Cấm nói từ "say" — ai lỡ miệng uống 1 ngụm!');
    expect(gsAfterJ.lastResolutionNote).toContain('Cấm nói từ "say"');

    const ruleId = addedJRule.id;
    const countBeforeRemove = gsAfterJ.customRules.length;
    // Unauthorized third player (non-host, non-author) cannot remove rule
    const thirdPlayer = jDrawerId === guestB.playerId ? guestA : guestB;
    if (thirdPlayer.playerId !== host.playerId && thirdPlayer.playerId !== jDrawerId) {
      const unauthRemove = store.applyGameAction(roomCode, thirdPlayer.playerId, {
        gameId: 'kings_cup',
        type: 'remove_rule',
        ruleId
      });
      expect(unauthRemove).toEqual(expect.objectContaining({ ok: false, code: 'UNAUTHORIZED' }));
    }

    // Host (or author) can remove the rule
    const validRemove = store.applyGameAction(roomCode, host.playerId, {
      gameId: 'kings_cup',
      type: 'remove_rule',
      ruleId
    });
    expect(validRemove.ok).toBe(true);
    if (validRemove.ok) {
      const afterRemoveRules = (validRemove.room.gameState as KingsCupState).customRules;
      expect(afterRemoveRules).toHaveLength(countBeforeRemove - 1);
      expect(afterRemoveRules.some((r) => r.id === ruleId)).toBe(false);
    }

    // Rank 10 adds house_rule kind & Rank 9 sets starterWord
    const tenHit = drawUntilRank(store, roomCode, host.playerId, guestA.playerId, new Set(['10']));
    const tenDrawer = tenHit.state.currentCard!.drawnByPlayerId;
    const addHouse = store.applyGameAction(roomCode, tenDrawer, {
      gameId: 'kings_cup',
      type: 'add_rule',
      ruleText: 'uống bằng tay trái'
    });
    expect(addHouse.ok).toBe(true);
    if (addHouse.ok) {
      const rules = (addHouse.room.gameState as KingsCupState).customRules;
      const rule = rules[rules.length - 1];
      expect(rule.kind).toBe('house_rule');
      expect(rule.text).toBe('Luật bàn: Uống bằng tay trái — vi phạm uống 1 ngụm!');
    }

    const nineHit = drawUntilRank(store, roomCode, host.playerId, guestA.playerId, new Set(['9']));
    expect(nineHit.state.currentCard!.ruleTitle).toBe('Nối Chữ');
    expect('starterWord' in nineHit.state.currentCard!).toBe(false);
  });

  it('auto-formats custom prompts in Most Likely, NHIE (with sip rollback), and Truth or Dare reroll/custom', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['Host', 'Guest']);
    const [host, guest] = players;

    // 1. Most Likely short phrase -> full question
    expect(store.hostStartGame(roomCode, host.playerId, 'most_likely').ok).toBe(true);
    const mlCustom = store.applyGameAction(roomCode, host.playerId, {
      gameId: 'most_likely',
      type: 'set_custom_prompt',
      text: 'hay trễ hẹn nhất hội'
    });
    expect(mlCustom.ok).toBe(true);
    if (mlCustom.ok) {
      const gs = mlCustom.room.gameState as Extract<GameState, { gameId: 'most_likely' }>;
      expect(gs.currentPrompt.text).toBe('Ai là người hay trễ hẹn nhất hội?');
    }

    // 2. Never Have I Ever custom prompt + sip rollback
    expect(store.hostStartGame(roomCode, host.playerId, 'never_have_i_ever').ok).toBe(true);
    const drankFirst = store.applyGameAction(roomCode, guest.playerId, {
      gameId: 'never_have_i_ever',
      type: 'respond',
      choice: 'drank'
    });
    expect(drankFirst.ok).toBe(true);
    if (drankFirst.ok) {
      expect(drankFirst.room.players.find((p) => p.id === guest.playerId)!.sips).toBe(1);
    }

    const nhieCustom = store.applyGameAction(roomCode, host.playerId, {
      gameId: 'never_have_i_ever',
      type: 'set_custom_prompt',
      text: 'quên ví ở nhà'
    });
    expect(nhieCustom.ok).toBe(true);
    if (nhieCustom.ok) {
      const gs = nhieCustom.room.gameState as Extract<GameState, { gameId: 'never_have_i_ever' }>;
      expect(gs.currentPrompt.isCustom).toBe(true);
      expect(gs.currentPrompt.text).toBe('Tôi chưa từng quên ví ở nhà.');
      expect(gs.responsesByPlayerId).toEqual({});
      expect(nhieCustom.room.players.find((p) => p.id === guest.playerId)!.sips).toBe(0);
    }

    // 3. Truth or Dare reroll_prompt & set_custom_prompt
    expect(store.hostStartGame(roomCode, host.playerId, 'truth_or_dare').ok).toBe(true);
    const chose = store.applyGameAction(roomCode, host.playerId, {
      gameId: 'truth_or_dare',
      type: 'choose_mode',
      mode: 'truth'
    });
    expect(chose.ok).toBe(true);
    if (!chose.ok) throw new Error(chose.message);
    const firstId = (chose.room.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>)
      .currentPrompt!.id;

    const rerolled = store.applyGameAction(roomCode, host.playerId, {
      gameId: 'truth_or_dare',
      type: 'reroll_prompt'
    });
    expect(rerolled.ok).toBe(true);
    if (rerolled.ok) {
      const rerolledPrompt = (
        rerolled.room.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>
      ).currentPrompt!;
      expect(rerolledPrompt.id).not.toBe(firstId);
    }

    const todCustom = store.applyGameAction(roomCode, host.playerId, {
      gameId: 'truth_or_dare',
      type: 'set_custom_prompt',
      text: 'bí mật lớn nhất của bạn'
    });
    expect(todCustom.ok).toBe(true);
    if (todCustom.ok) {
      const customPrompt = (
        todCustom.room.gameState as Extract<GameState, { gameId: 'truth_or_dare' }>
      ).currentPrompt!;
      expect(customPrompt.isCustom).toBe(true);
      expect(customPrompt.text).toBe('Bí mật lớn nhất của bạn?');
    }
  });
});

describe('Game 5: Gián Điệp Bàn Nhậu (undercover_spy)', () => {
  it('isolates secret words per player, hides role/opponent word until finish, and resolves civilian & spy wins', () => {
    expect(UNDERCOVER_WORD_PAIRS.length).toBeGreaterThanOrEqual(30);
    const { store, roomCode, players } = setupRoomWithPlayers(['An', 'Bình', 'Châu', 'Dũng']);
    const [p1, p2, p3, p4] = players;

    const start = store.hostStartGame(roomCode, p1.playerId, 'undercover_spy', { spyCount: 1 });
    expect(start.ok).toBe(true);
    if (!start.ok) throw new Error(start.message);

    // Inspect each player's projected snapshot
    const snapsByPlayer = players.map((p) => ({
      player: p,
      snap: store.getSnapshotForPlayer(roomCode, p.playerId)!
    }));

    const wordCounts = new Map<string, string[]>();
    for (const { player, snap } of snapsByPlayer) {
      expect(hasNoCountdownTimerFields(snap)).toBe(true);
      const gs = snap.gameState as Extract<GameState, { gameId: 'undercover_spy' }>;
      expect(gs.stage).toBe('describe');
      expect(gs.spyCount).toBe(1);
      expect(gs.mySecret).not.toBeNull();
      expect(gs.mySecret!.role).toBeUndefined();
      expect(gs.revealedSummary).toBeNull();
      const list = wordCounts.get(gs.mySecret!.word) ?? [];
      list.push(player.playerId);
      wordCounts.set(gs.mySecret!.word, list);
    }

    expect(wordCounts.size).toBe(2);
    const entries = Array.from(wordCounts.entries());
    const spyEntry = entries.find(([, ids]) => ids.length === 1)!;
    const civEntry = entries.find(([, ids]) => ids.length === 3)!;
    const [spyWord, [spyId]] = spyEntry;
    const [civWord, civIds] = civEntry;

    // Civilian snapshot JSON must never contain spyWord
    const civJson = JSON.stringify(store.getSnapshotForPlayer(roomCode, civIds[0]));
    expect(civJson.includes(spyWord)).toBe(false);

    // Open voting & vote out the Spy -> civilians win
    expect(
      store.applyGameAction(roomCode, p1.playerId, {
        gameId: 'undercover_spy',
        type: 'open_voting'
      }).ok
    ).toBe(true);

    for (const cid of civIds) {
      expect(
        store.applyGameAction(roomCode, cid, {
          gameId: 'undercover_spy',
          type: 'cast_vote',
          targetPlayerId: spyId
        }).ok
      ).toBe(true);
    }
    expect(
      store.applyGameAction(roomCode, spyId, {
        gameId: 'undercover_spy',
        type: 'cast_vote',
        targetPlayerId: civIds[0]
      }).ok
    ).toBe(true);

    const revealRes = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'undercover_spy',
      type: 'reveal_votes'
    });
    expect(revealRes.ok).toBe(true);
    if (revealRes.ok) {
      const gs = store.getSnapshotForPlayer(roomCode, p1.playerId)!.gameState as Extract<
        GameState,
        { gameId: 'undercover_spy' }
      >;
      expect(gs.stage).toBe('finished');
      expect(gs.winnerFaction).toBe('civilians');
      expect(gs.revealedSummary).toEqual({
        civilianWord: civWord,
        spyWord,
        spyPlayerIds: [spyId]
      });
    }

    // Start new match & test tie then spy victory when eliminating civilians
    const newMatch = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'undercover_spy',
      type: 'new_match'
    });
    expect(newMatch.ok).toBe(true);

    const snaps2 = players.map((p) => ({
      id: p.playerId,
      gs: store.getSnapshotForPlayer(roomCode, p.playerId)!.gameState as Extract<
        GameState,
        { gameId: 'undercover_spy' }
      >
    }));
    const groups2 = new Map<string, string[]>();
    for (const item of snaps2) {
      const list = groups2.get(item.gs.mySecret!.word) ?? [];
      list.push(item.id);
      groups2.set(item.gs.mySecret!.word, list);
    }
    const civIds2 = Array.from(groups2.values()).find((ids) => ids.length === 3)!;
    const spyId2 = Array.from(groups2.values()).find((ids) => ids.length === 1)![0];

    // Round 1 tie (2 vs 2) -> stage='reveal' with lastRoundTied=true -> next_round
    store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'open_voting' });
    store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'cast_vote', targetPlayerId: p2.playerId });
    store.applyGameAction(roomCode, p2.playerId, { gameId: 'undercover_spy', type: 'cast_vote', targetPlayerId: p1.playerId });
    store.applyGameAction(roomCode, p3.playerId, { gameId: 'undercover_spy', type: 'cast_vote', targetPlayerId: p2.playerId });
    store.applyGameAction(roomCode, p4.playerId, { gameId: 'undercover_spy', type: 'cast_vote', targetPlayerId: p1.playerId });
    const tieReveal = store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'reveal_votes' });
    expect(tieReveal.ok).toBe(true);
    if (tieReveal.ok) {
      const gs = tieReveal.room.gameState as Extract<GameState, { gameId: 'undercover_spy' }>;
      expect(gs.stage).toBe('reveal');
      expect(gs.lastRoundTied).toBe(true);
      expect(gs.alivePlayerIds).toHaveLength(4);
    }

    expect(
      store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'next_round' }).ok
    ).toBe(true);

    // Eliminate two civilians across rounds 2 & 3 -> 1 spy vs 1 civilian -> spies win
    store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'open_voting' });
    store.applyGameAction(roomCode, spyId2, { gameId: 'undercover_spy', type: 'cast_vote', targetPlayerId: civIds2[0] });
    store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'reveal_votes' });
    store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'next_round' });

    store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'open_voting' });
    store.applyGameAction(roomCode, spyId2, { gameId: 'undercover_spy', type: 'cast_vote', targetPlayerId: civIds2[1] });
    const spyWin = store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'reveal_votes' });
    expect(spyWin.ok).toBe(true);
    if (spyWin.ok) {
      const gs = spyWin.room.gameState as Extract<GameState, { gameId: 'undercover_spy' }>;
      expect(gs.stage).toBe('finished');
      expect(gs.winnerFaction).toBe('spies');
    }
  });
});

describe('Game 6: Tâm Sự Đêm Khuya (deep_talk)', () => {
  it('contains >=100 questions across 5 topics, draws non-repeating cards, and switches topics cleanly', () => {
    expect(DEEP_TALK_DECK.length).toBeGreaterThanOrEqual(100);
    const topics = ['year_review', 'friendship', 'love', 'self', 'future'] as const;
    for (const t of topics) {
      expect(DEEP_TALK_DECK.filter((q) => q.topic === t).length).toBeGreaterThanOrEqual(20);
    }

    const { store, roomCode, players } = setupRoomWithPlayers(['An', 'Vy']);
    const [p1, p2] = players;

    const start = store.hostStartGame(roomCode, p1.playerId, 'deep_talk', { topic: 'love' });
    expect(start.ok).toBe(true);
    if (!start.ok) throw new Error(start.message);
    expect(hasNoCountdownTimerFields(start.room)).toBe(true);

    const startGs = start.room.gameState as Extract<GameState, { gameId: 'deep_talk' }>;
    expect(startGs.topic).toBe('love');
    expect(startGs.currentPrompt.topic).toBe('love');

    const firstId = startGs.currentPrompt.id;
    const changed = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'deep_talk',
      type: 'change_card'
    });
    expect(changed.ok).toBe(true);
    if (changed.ok) {
      const gs = changed.room.gameState as Extract<GameState, { gameId: 'deep_talk' }>;
      expect(gs.round).toBe(1);
      expect(gs.turnPlayerId).toBe(p1.playerId);
      expect(gs.currentPrompt.id).not.toBe(firstId);
      expect(gs.currentPrompt.topic).toBe('love');
    }

    const next = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'deep_talk',
      type: 'next_card'
    });
    expect(next.ok).toBe(true);
    if (next.ok) {
      const gs = next.room.gameState as Extract<GameState, { gameId: 'deep_talk' }>;
      expect(gs.round).toBe(2);
      expect(gs.turnPlayerId).toBe(p2.playerId);
    }

    const switched = store.applyGameAction(roomCode, p2.playerId, {
      gameId: 'deep_talk',
      type: 'set_topic',
      topic: 'friendship'
    });
    expect(switched.ok).toBe(true);
    if (switched.ok) {
      const gs = switched.room.gameState as Extract<GameState, { gameId: 'deep_talk' }>;
      expect(gs.topic).toBe('friendship');
      expect(gs.currentPrompt.topic).toBe('friendship');
    }
  });
});

describe('Persistence & clock-based reflex synchronization', () => {
  it('persists and restores rooms with Kings Cup rules and Undercover Spy secret isolation across RoomStore restarts', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sipspill-persist-'));
    const snapshotPath = path.join(tmpDir, 'rooms.json');

    try {
      const store1 = new RoomStore({ persistenceFilePath: snapshotPath });
      const created = store1.createRoom('MinhHost', 'crown');
      expect(created.ok).toBe(true);
      if (!created.ok) throw new Error(created.error);

      const j1 = store1.joinRoom(created.roomCode, 'Lan', 'beer');
      const j2 = store1.joinRoom(created.roomCode, 'Huy', 'flame');
      expect(j1.ok && j2.ok).toBe(true);
      if (!j1.ok || !j2.ok) throw new Error('Join failed');

      expect(
        store1.hostStartGame(created.roomCode, created.playerId, 'undercover_spy', {
          spyCount: 1
        }).ok
      ).toBe(true);
      await store1.persistRoom(created.roomCode);

      const originalHostSnap = store1.getSnapshotForPlayer(
        created.roomCode,
        created.playerId
      )!;
      const originalHostWord =
        originalHostSnap.gameState?.gameId === 'undercover_spy'
          ? originalHostSnap.gameState.mySecret?.word
          : undefined;
      expect(originalHostWord).toBeTruthy();

      // Simulate cold serverless instance / process restart
      const store2 = new RoomStore({
        persistenceFilePath: snapshotPath,
        isServerless: true
      });
      const loaded = await store2.ensureRoomLoaded(created.roomCode);
      expect(loaded).toBe(true);

      expect(
        store2.validatePlayerSession(
          created.roomCode,
          created.playerId,
          created.sessionToken
        )
      ).toBe(true);

      const restoredHostSnap = store2.getSnapshotForPlayer(
        created.roomCode,
        created.playerId
      )!;
      expect(restoredHostSnap.players).toHaveLength(3);
      expect(
        restoredHostSnap.gameState?.gameId === 'undercover_spy'
          ? restoredHostSnap.gameState.mySecret?.word
          : undefined
      ).toBe(originalHostWord);
      expect(
        restoredHostSnap.gameState?.gameId === 'undercover_spy'
          ? restoredHostSnap.gameState.revealedSummary
          : 'leak'
      ).toBeNull();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('advances Kings Cup Rank 5 arming beats 3 -> 2 -> 1 -> go deterministically by server clock', () => {
    const privateState = createEmptyPrivateState();
    privateState.reflexBeatMs = 500;
    privateState.reflexStartMs = 10_000;

    const kcState: KingsCupState = {
      gameId: 'kings_cup',
      round: 1,
      turnPlayerId: 'p1',
      deckRemaining: 51,
      drawnCount: 1,
      currentCard: null,
      kingsCupCount: 0,
      customRules: [],
      buddyPair: null,
      requiresTargetPick: false,
      requiresRuleInput: false,
      reflexRound: {
        stage: 'arming',
        beat: 3,
        active: false,
        tappedOrder: [],
        loserId: null
      },
      awaitingResolution: true,
      gameOverReason: null
    };

    expect(syncReflexStageByClock(kcState, privateState, 10_200)).toBe(false);
    expect(kcState.reflexRound?.beat).toBe(3);

    expect(syncReflexStageByClock(kcState, privateState, 10_500)).toBe(true);
    expect(kcState.reflexRound?.beat).toBe(2);

    expect(syncReflexStageByClock(kcState, privateState, 11_000)).toBe(true);
    expect(kcState.reflexRound?.beat).toBe(1);

    expect(syncReflexStageByClock(kcState, privateState, 11_500)).toBe(true);
    expect(kcState.reflexRound?.stage).toBe('go');
    expect(kcState.reflexRound?.beat).toBeNull();
    expect(kcState.reflexRound?.active).toBe(true);
    expect(privateState.reflexStartMs).toBeNull();
  });

  it('deals undercover_spy secret words to all seated players even if one phone is temporarily disconnected', () => {
    const store = new RoomStore({ disablePersistence: true });
    const host = store.createRoom('An', 'crown');
    expect(host.ok).toBe(true);
    if (!host.ok) return;

    const p2 = store.joinRoom(host.roomCode, 'Binh', 'beer');
    const p3 = store.joinRoom(host.roomCode, 'Chi', 'flame');
    const p4 = store.joinRoom(host.roomCode, 'Dung', 'sparkles');
    expect(p2.ok && p3.ok && p4.ok).toBe(true);
    if (!p2.ok || !p3.ok || !p4.ok) return;

    store.rejoinRoom(host.roomCode, host.playerId, host.sessionToken);
    store.rejoinRoom(host.roomCode, p2.playerId, p2.sessionToken);
    store.rejoinRoom(host.roomCode, p3.playerId, p3.sessionToken);
    // p4 (Dung) is seated in room.players, currently connected: false (switched app)

    const started = store.hostStartGame(host.roomCode, host.playerId, 'undercover_spy', {
      spyCount: 1
    });
    expect(started.ok).toBe(true);

    const p4Snap = store.getSnapshotForPlayer(host.roomCode, p4.playerId)!;
    expect(p4Snap.gameState?.gameId).toBe('undercover_spy');
    if (p4Snap.gameState?.gameId === 'undercover_spy') {
      expect(p4Snap.gameState.mySecret?.word).toBeTruthy();
      expect(p4Snap.gameState.alivePlayerIds).toHaveLength(4);
      expect(p4Snap.gameState.alivePlayerIds).toContain(p4.playerId);
    }
  });

  it('enforces CAS expectedStateVersion and onlyIfAbsent on InMemoryCasAdapter', async () => {
    const adapter = new InMemoryCasAdapter();
    expect(adapter.name).toBe('upstash-redis');

    const record = {
      code: 'CAS01',
      createdAt: 1000,
      phase: 'lobby' as const,
      players: [],
      activeGameId: null,
      gameState: null,
      feed: [],
      stateVersion: 1,
      tokensByPlayerId: {},
      cheersCooldownByPlayerId: {},
      lastSeenByPlayerId: {},
      lastCheers: null,
      emptySince: null,
      privateState: {
        kingsCupDeck: [],
        todUsedIds: [],
        mlDeckQueue: [],
        mlVotes: {},
        nhieDeckQueue: [],
        deepTalkUsedIds: [],
        spySecret: null,
        reflexStartMs: null,
        reflexBeatMs: 700
      }
    };

    expect(await adapter.saveRoom(record, { onlyIfAbsent: true })).toEqual({ saved: true });
    expect(await adapter.saveRoom(record, { onlyIfAbsent: true })).toMatchObject({
      saved: false,
      conflict: true
    });

    const v2 = { ...record, stateVersion: 2 };
    expect(await adapter.saveRoom(v2, { expectedStateVersion: 1 })).toEqual({ saved: true });
    expect(
      await adapter.saveRoom({ ...record, stateVersion: 3 }, { expectedStateVersion: 1 })
    ).toMatchObject({
      saved: false,
      conflict: true,
      currentVersion: 2
    });

    await adapter.touchPresence('CAS01', 'p1', 12_345);
    await adapter.touchPresence('CAS01', 'p1', 9_999);
    expect(await adapter.loadPresence('CAS01')).toEqual({ p1: 12_345 });
  });
});

describe('Competitive Audit Upgrades: Paranoia, Mr. White, Deep Talk 3-Tier, Inside Jokes, Reactions, Non-Alc & Wrapped', () => {
  it('runs Game 7: Thì Thầm Tò Mò (paranoia) with strict secret prompt isolation, mystery vs drink reveal, and turn handoff', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['An', 'Binh', 'Chi']);
    const [p1, p2, p3] = players;

    const start = store.hostStartGame(roomCode, p1.playerId, 'paranoia');
    expect(start.ok).toBe(true);
    if (!start.ok) return;

    const p1Snap = store.getSnapshotForPlayer(roomCode, p1.playerId)!;
    const p2Snap = store.getSnapshotForPlayer(roomCode, p2.playerId)!;
    const p3Snap = store.getSnapshotForPlayer(roomCode, p3.playerId)!;
    expect(p1Snap.gameState?.gameId).toBe('paranoia');
    if (p1Snap.gameState?.gameId !== 'paranoia') return;
    expect(p1Snap.gameState.secretPromptForAsker).toBeTruthy();
    const firstPrompt = p1Snap.gameState.secretPromptForAsker!;

    // Non-askers MUST NOT see secretPromptForAsker
    if (p2Snap.gameState?.gameId === 'paranoia') {
      expect(p2Snap.gameState.secretPromptForAsker).toBeNull();
    }
    if (p3Snap.gameState?.gameId === 'paranoia') {
      expect(p3Snap.gameState.secretPromptForAsker).toBeNull();
    }

    // p1 rerolls then sets a custom prompt, then picks p2
    expect(
      store.applyGameAction(roomCode, p1.playerId, { gameId: 'paranoia', type: 'reroll_prompt' }).ok
    ).toBe(true);
    expect(
      store.applyGameAction(roomCode, p1.playerId, {
        gameId: 'paranoia',
        type: 'set_custom_prompt',
        text: 'hay trễ hẹn nhất hội'
      }).ok
    ).toBe(true);
    const afterCustom = store.getSnapshotForPlayer(roomCode, p1.playerId)!;
    if (afterCustom.gameState?.gameId === 'paranoia') {
      expect(afterCustom.gameState.secretPromptForAsker).toContain('Ai là người hay trễ hẹn nhất hội');
      expect(afterCustom.gameState.secretPromptForAsker).not.toBe(firstPrompt);
    }

    const picked = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'paranoia',
      type: 'pick_target',
      targetPlayerId: p2.playerId
    });
    expect(picked.ok).toBe(true);

    // During dilemma, even asker no longer receives secretPromptForAsker, and p3 cannot resolve p2's dilemma
    const p1Dilemma = store.getSnapshotForPlayer(roomCode, p1.playerId)!;
    if (p1Dilemma.gameState?.gameId === 'paranoia') {
      expect(p1Dilemma.gameState.stage).toBe('dilemma');
      expect(p1Dilemma.gameState.secretPromptForAsker).toBeNull();
      expect(p1Dilemma.gameState.revealedPrompt).toBeNull();
    }
    const p3Blocked = store.applyGameAction(roomCode, p3.playerId, {
      gameId: 'paranoia',
      type: 'resolve_dilemma',
      choice: 'drink_to_reveal'
    });
    expect(p3Blocked.ok).toBe(false);

    // p2 drinks +1 sip to reveal prompt
    const revealed = store.applyGameAction(roomCode, p2.playerId, {
      gameId: 'paranoia',
      type: 'resolve_dilemma',
      choice: 'drink_to_reveal'
    });
    expect(revealed.ok).toBe(true);
    const p3After = store.getSnapshotForPlayer(roomCode, p3.playerId)!;
    expect(p3After.players.find((p) => p.id === p2.playerId)?.sips).toBe(1);
    if (p3After.gameState?.gameId === 'paranoia') {
      expect(p3After.gameState.outcome).toBe('revealed');
      expect(p3After.gameState.revealedPrompt).toContain('hay trễ hẹn nhất hội');
    }

    // Round 2 passes turn to p2; p2 picks p3 and p3 accepts mystery (0 sips, stays null forever)
    expect(
      store.applyGameAction(roomCode, p2.playerId, { gameId: 'paranoia', type: 'next_turn' }).ok
    ).toBe(true);
    expect(
      store.applyGameAction(roomCode, p2.playerId, {
        gameId: 'paranoia',
        type: 'pick_target',
        targetPlayerId: p3.playerId
      }).ok
    ).toBe(true);
    expect(
      store.applyGameAction(roomCode, p3.playerId, {
        gameId: 'paranoia',
        type: 'resolve_dilemma',
        choice: 'accept_mystery'
      }).ok
    ).toBe(true);
    const finalSnap = store.getSnapshotForPlayer(roomCode, p3.playerId)!;
    expect(finalSnap.players.find((p) => p.id === p3.playerId)?.sips).toBe(0);
    if (finalSnap.gameState?.gameId === 'paranoia') {
      expect(finalSnap.gameState.outcome).toBe('kept_secret');
      expect(finalSnap.gameState.revealedPrompt).toBeNull();
    }
  });

  it('supports Mr. White in undercover_spy: blank word, last-chance guess comeback win, and stat tracking', () => {
    const { store, roomCode, players } = setupRoomWithPlayers(['An', 'Binh', 'Chi', 'Dung', 'Em']);
    const [p1] = players;

    const start = store.hostStartGame(roomCode, p1.playerId, 'undercover_spy', {
      spyCount: 1,
      includeMrWhite: true
    });
    expect(start.ok).toBe(true);
    if (!start.ok) return;

    let mrWhiteId = '';
    let civilianWord = '';
    for (const p of players) {
      const snap = store.getSnapshotForPlayer(roomCode, p.playerId)!;
      if (snap.gameState?.gameId === 'undercover_spy') {
        expect(snap.gameState.hasMrWhite).toBe(true);
        if (snap.gameState.mySecret?.isMrWhite) {
          mrWhiteId = p.playerId;
          expect(snap.gameState.mySecret.word).toBe('');
        } else if (snap.gameState.mySecret?.word) {
          // Spy count = 1 so at least 3 players share the civilian word
          const word = snap.gameState.mySecret.word;
          if (!civilianWord) {
            civilianWord = word;
          }
        }
      }
    }
    expect(mrWhiteId).toBeTruthy();

    // Find true civilian word by finding word held by >1 player
    const wordCounts = new Map<string, number>();
    for (const p of players) {
      const snap = store.getSnapshotForPlayer(roomCode, p.playerId)!;
      if (snap.gameState?.gameId === 'undercover_spy' && snap.gameState.mySecret?.word) {
        const w = snap.gameState.mySecret.word;
        wordCounts.set(w, (wordCounts.get(w) ?? 0) + 1);
      }
    }
    for (const [w, count] of wordCounts.entries()) {
      if (count >= 2) {
        civilianWord = w;
      }
    }
    expect(civilianWord).toBeTruthy();

    // Open voting & vote out Mr. White
    expect(store.applyGameAction(roomCode, p1.playerId, { gameId: 'undercover_spy', type: 'open_voting' }).ok).toBe(true);
    for (const p of players) {
      if (p.playerId !== mrWhiteId) {
        store.applyGameAction(roomCode, p.playerId, {
          gameId: 'undercover_spy',
          type: 'cast_vote',
          targetPlayerId: mrWhiteId
        });
      }
    }
    const revealed = store.applyGameAction(roomCode, p1.playerId, {
      gameId: 'undercover_spy',
      type: 'reveal_votes'
    });
    expect(revealed.ok).toBe(true);
    if (revealed.ok) {
      const gs = revealed.room.gameState as Extract<GameState, { gameId: 'undercover_spy' }>;
      expect(gs.stage).toBe('mr_white_guess');
      expect(gs.mrWhiteGuessTargetId).toBe(mrWhiteId);
    }

    // Mr. White guesses normalized civilian word -> wins immediately
    const winRes = store.applyGameAction(roomCode, mrWhiteId, {
      gameId: 'undercover_spy',
      type: 'mr_white_guess',
      guess: `  ${civilianWord.toUpperCase()}  `
    });
    expect(winRes.ok).toBe(true);
    if (winRes.ok) {
      const gs = winRes.room.gameState as Extract<GameState, { gameId: 'undercover_spy' }>;
      expect(gs.stage).toBe('finished');
      expect(gs.winnerFaction).toBe('mr_white');
      expect(winRes.room.partyStats.spyWinsByPlayerId[mrWhiteId]).toBe(1);
    }
  });

  it('supports Deep Talk 3-tier depths (>=120 prompts), anonymous Lobby inside-jokes, quick reactions, non-alc mode, and random picker', () => {
    expect(DEEP_TALK_DECK.length).toBeGreaterThanOrEqual(120);
    expect(DEEP_TALK_DECK.filter((q) => q.depth === 'wildcard').length).toBeGreaterThanOrEqual(15);

    const { store, roomCode, players } = setupRoomWithPlayers(['An', 'Binh']);
    const [p1, p2] = players;

    // Non-alcoholic toggle + quick reaction + random picker
    const nonAlc = store.partySetNonAlcoholic(roomCode, p2.playerId, true);
    expect(nonAlc.ok).toBe(true);
    if (nonAlc.ok) {
      expect(nonAlc.room.players.find((p) => p.id === p2.playerId)?.nonAlcoholic).toBe(true);
    }

    const react1 = store.partyReact(roomCode, p1.playerId, 'busted');
    expect(react1.ok).toBe(true);
    const reactCooldown = store.partyReact(roomCode, p1.playerId, 'laugh');
    expect(reactCooldown.ok).toBe(false);

    const spun = store.partySpinPicker(roomCode, p1.playerId, 'Mở bát vòng 1');
    expect(spun.ok).toBe(true);
    if (spun.ok) {
      expect(spun.picker.candidateNames.length).toBe(2);
    }

    // Anonymous Lobby inside joke should increment count without exposing text or author, then feed into Most Likely
    const joked = store.partySubmitInsideJoke(roomCode, p2.playerId, 'most_likely', 'ngủ gục sớm nhất');
    expect(joked.ok).toBe(true);
    if (joked.ok) {
      expect(joked.room.insideJokeCounts.most_likely).toBe(1);
      expect(JSON.stringify(joked.room)).not.toContain('ngủ gục sớm nhất');
      expect(joked.room.feed[joked.room.feed.length - 1]?.playerNickname).toBeUndefined();
    }

    const startedMl = store.hostStartGame(roomCode, p1.playerId, 'most_likely');
    expect(startedMl.ok).toBe(true);
    if (startedMl.ok && startedMl.room.gameState?.gameId === 'most_likely') {
      expect(startedMl.room.gameState.currentPrompt.text).toContain('Ai là người ngủ gục sớm nhất');
      expect(startedMl.room.gameState.currentPrompt.isCustom).toBe(true);
      expect(startedMl.room.insideJokeCounts.most_likely).toBe(0);
    }

    // Deep talk depth switch
    const startedDt = store.hostStartGame(roomCode, p1.playerId, 'deep_talk', {
      topic: 'love',
      depth: 'wildcard'
    });
    expect(startedDt.ok).toBe(true);
    if (startedDt.ok && startedDt.room.gameState?.gameId === 'deep_talk') {
      expect(startedDt.room.gameState.depth).toBe('wildcard');
      expect(startedDt.room.gameState.currentPrompt.depth).toBe('wildcard');
    }
  });
});
