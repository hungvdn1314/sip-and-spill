import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '../../shared/protocol';
import type { AvatarId, KingsCupState, RoomSnapshot } from '../../shared/types';
import { startServer, type StartedServer } from '../../server/app';
import { InMemoryCasAdapter } from '../../server/persistence';

interface WsClientHandle {
  ws: WebSocket;
  playerId: string;
  sessionToken: string;
  nickname: string;
  latestRoom: RoomSnapshot | null;
  cheersBursts: Array<{ id: string; label: string }>;
  errors: Array<{ code: string; message: string }>;
  waitFor: <T extends ServerMessage['type']>(
    type: T,
    predicate: (msg: Extract<ServerMessage, { type: T }>) => boolean,
    timeoutMs?: number
  ) => Promise<Extract<ServerMessage, { type: T }>>;
  send: (msg: ClientMessage) => void;
  close: () => Promise<void>;
}

function hasNoTimerFields(obj: unknown): boolean {
  const forbidden = new Set([
    'timer',
    'countdown',
    'timeLeft',
    'remainingSeconds',
    'expiresAt',
    'turnDeadline',
    'turnTimeoutMs'
  ]);
  const stack: unknown[] = [obj];
  const seen = new Set<object>();
  while (stack.length > 0) {
    const cur = stack.pop();
    if (!cur || typeof cur !== 'object' || seen.has(cur)) continue;
    seen.add(cur);
    if (Array.isArray(cur)) {
      for (const item of cur) stack.push(item);
      continue;
    }
    for (const [k, v] of Object.entries(cur as Record<string, unknown>)) {
      if (forbidden.has(k)) return false;
      stack.push(v);
    }
  }
  return true;
}

async function openWsClient(wsUrl: string, nickname: string): Promise<WsClientHandle> {
  const ws = new WebSocket(wsUrl);
  const messages: ServerMessage[] = [];
  const waiters: Array<{
    type: ServerMessage['type'];
    predicate: (msg: ServerMessage) => boolean;
    resolve: (msg: ServerMessage) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  const handle: WsClientHandle = {
    ws,
    playerId: '',
    sessionToken: '',
    nickname,
    latestRoom: null,
    cheersBursts: [],
    errors: [],
    waitFor: (type, predicate, timeoutMs = 8000) => {
      // Check already buffered messages from newest? No, check matching buffered messages first
      for (const existing of messages) {
        if (existing.type === type && predicate(existing)) {
          return Promise.resolve(existing as Extract<ServerMessage, { type: typeof type }>);
        }
      }

      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          const idx = waiters.findIndex((w) => w.timer === timer);
          if (idx >= 0) waiters.splice(idx, 1);
          reject(new Error(`Timed out waiting for ${type} on client ${handle.nickname}`));
        }, timeoutMs);

        waiters.push({
          type,
          predicate: predicate as (msg: ServerMessage) => boolean,
          resolve: resolve as (msg: ServerMessage) => void,
          reject,
          timer
        });
      });
    },
    send: (msg) => {
      ws.send(JSON.stringify(msg));
    },
    close: () =>
      new Promise<void>((resolve) => {
        if (ws.readyState === WebSocket.CLOSED) {
          resolve();
          return;
        }
        ws.once('close', () => resolve());
        ws.close();
      })
  };

  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString('utf8')) as ServerMessage;
    messages.push(msg);
    if (msg.type === 'room:welcome') {
      handle.playerId = msg.playerId;
      handle.sessionToken = msg.sessionToken;
      handle.latestRoom = msg.room;
    } else if (msg.type === 'room:state') {
      handle.latestRoom = msg.room;
    } else if (msg.type === 'party:cheers_burst') {
      handle.cheersBursts.push({ id: msg.cheers.id, label: msg.cheers.label });
    } else if (msg.type === 'error') {
      handle.errors.push({ code: msg.code, message: msg.message });
    }

    for (let i = waiters.length - 1; i >= 0; i -= 1) {
      const waiter = waiters[i];
      if (msg.type === waiter.type && waiter.predicate(msg)) {
        clearTimeout(waiter.timer);
        waiters.splice(i, 1);
        waiter.resolve(msg);
      }
    }
  });

  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', (err) => reject(err));
  });

  return handle;
}

describe('10-Client Real-Time Room Synchronization (HTTP + WebSocket)', () => {
  let started: StartedServer;
  let baseUrl: string;
  let wsUrl: string;
  const openHandles: WsClientHandle[] = [];

  beforeAll(async () => {
    started = await startServer(0, '127.0.0.1', { reflexBeatMs: 15 });
    baseUrl = `http://127.0.0.1:${started.port}`;
    wsUrl = `ws://127.0.0.1:${started.port}/ws`;
  });

  afterAll(async () => {
    await Promise.all(openHandles.map((c) => c.close()));
    await started.close();
  });

  async function waitAllRoomVersion(
    clients: WsClientHandle[],
    minVersion: number,
    extraPredicate?: (room: RoomSnapshot) => boolean
  ): Promise<RoomSnapshot> {
    const snapshots = await Promise.all(
      clients.map(async (c) => {
        const msg = await c.waitFor(
          'room:state',
          (m) =>
            m.room.stateVersion >= minVersion &&
            (!extraPredicate || extraPredicate(m.room))
        );
        return msg.room;
      })
    );
    const first = snapshots[0];
    for (const snap of snapshots) {
      expect(snap.stateVersion).toBe(first.stateVersion);
      expect(snap.players.length).toBe(first.players.length);
      expect(hasNoTimerFields(snap)).toBe(true);
    }
    return first;
  }

  it('syncs 10 concurrent clients across party sharing, all 4 games, reconnect, and host failover', async () => {
    // 1. Host creates room via POST /api/rooms
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'MinhHost', avatarId: 'crown' satisfies AvatarId })
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      roomCode: string;
      playerId: string;
      sessionToken: string;
      room: RoomSnapshot;
    };
    expect(created.roomCode).toHaveLength(5);

    const host = await openWsClient(wsUrl, 'MinhHost');
    openHandles.push(host);
    host.send({
      type: 'room:rejoin',
      roomCode: created.roomCode,
      playerId: created.playerId,
      sessionToken: created.sessionToken
    });
    await host.waitFor('room:welcome', (m) => m.playerId === created.playerId);

    // 2. 9 guests join concurrently via real WebSocket connections -> 10 concurrent clients
    const guestNames = [
      'Khách 1',
      'Khách 2',
      'Khách 3',
      'Khách 4',
      'Khách 5',
      'Khách 6',
      'Khách 7',
      'Khách 8',
      'Khách 9'
    ];
    const avatars: AvatarId[] = ['beer', 'flame', 'sparkles', 'music', 'dice', 'star', 'zap', 'beer', 'flame'];

    const guests = await Promise.all(
      guestNames.map(async (name, idx) => {
        const client = await openWsClient(wsUrl, name);
        openHandles.push(client);
        client.send({
          type: 'room:join',
          roomCode: created.roomCode,
          nickname: name,
          avatarId: avatars[idx]
        });
        await client.waitFor('room:welcome', () => true);
        return client;
      })
    );

    const clients: WsClientHandle[] = [host, ...guests];
    expect(clients).toHaveLength(10);

    // Verify all 10 clients converge on 10 connected players with identical stateVersion
    const syncedJoin = await waitAllRoomVersion(
      clients,
      1,
      (r) => r.players.length === 10 && r.players.every((p) => p.connected)
    );
    expect(syncedJoin.players).toHaveLength(10);

    // 3. Continuous party sharing across 10 clients
    const baseVer = syncedJoin.stateVersion;
    guests[0].send({ type: 'party:cheers' });
    await Promise.all(
      clients.map((c) =>
        c.waitFor('party:cheers_burst', (m) => m.cheers.fromPlayerId === guests[0].playerId)
      )
    );

    guests[1].send({ type: 'party:shout', message: 'Lên mồi anh em ơi!' });
    const afterShout = await waitAllRoomVersion(
      clients,
      baseVer + 1,
      (r) => r.feed.some((f) => f.type === 'shout' && f.message === 'Lên mồi anh em ơi!')
    );

    guests[2].send({ type: 'party:set_mood', mood: 'hyped' });
    const afterMood = await waitAllRoomVersion(
      clients,
      afterShout.stateVersion + 1,
      (r) => r.players.find((p) => p.id === guests[2].playerId)?.mood === 'hyped'
    );

    guests[3].send({ type: 'party:add_sip', delta: 2 });
    const afterSip = await waitAllRoomVersion(
      clients,
      afterMood.stateVersion + 1,
      (r) => (r.players.find((p) => p.id === guests[3].playerId)?.sips ?? 0) >= 2
    );

    // 4. Game 1: Bài Hoàng Đế (kings_cup) — draw cards & run Rank 5 reflex across all 10 clients
    host.send({ type: 'host:start_game', gameId: 'kings_cup' });
    let kcRoom = await waitAllRoomVersion(
      clients,
      afterSip.stateVersion + 1,
      (r) => r.phase === 'playing' && r.activeGameId === 'kings_cup'
    );

    let testedReflex10 = false;
    for (let attempt = 0; attempt < 4 && !testedReflex10; attempt += 1) {
      if (attempt > 0) {
        host.send({ type: 'host:replay_game' });
        kcRoom = await waitAllRoomVersion(
          clients,
          kcRoom.stateVersion + 1,
          (r) => r.phase === 'playing' && r.gameState?.gameId === 'kings_cup' && r.gameState.drawnCount === 0
        );
      }

      for (let drawIdx = 0; drawIdx < 52; drawIdx += 1) {
        if (kcRoom.phase === 'summary') break;
        const gs = kcRoom.gameState as KingsCupState;
        const drawer = clients.find((c) => c.playerId === gs.turnPlayerId) ?? host;
        drawer.send({ type: 'game:action', action: { gameId: 'kings_cup', type: 'draw_card' } });
        kcRoom = await waitAllRoomVersion(
          clients,
          kcRoom.stateVersion + 1,
          (r) =>
            r.gameState?.gameId === 'kings_cup' &&
            r.gameState.drawnCount === gs.drawnCount + 1
        );

        const drawnGs = kcRoom.gameState as KingsCupState;
        if (drawnGs.currentCard?.rank === '5' && drawnGs.reflexRound?.stage === 'ready') {
          const drawerClient = clients.find((c) => c.playerId === drawnGs.turnPlayerId) ?? host;
          drawerClient.send({
            type: 'game:action',
            action: { gameId: 'kings_cup', type: 'start_reflex' }
          });
          kcRoom = await waitAllRoomVersion(
            clients,
            kcRoom.stateVersion + 1,
            (r) => r.gameState?.gameId === 'kings_cup' && r.gameState.reflexRound?.stage === 'go'
          );

          // All 10 clients tap reflex simultaneously once GO is live
          const beforeTotalSips = kcRoom.players.reduce((acc, p) => acc + p.sips, 0);
          const preVer = kcRoom.stateVersion;
          for (const client of clients) {
            client.send({ type: 'game:action', action: { gameId: 'kings_cup', type: 'tap_reflex' } });
          }
          kcRoom = await waitAllRoomVersion(
            clients,
            preVer + 1,
            (r) =>
              r.gameState?.gameId === 'kings_cup' &&
              r.gameState.reflexRound?.stage === 'done' &&
              r.gameState.reflexRound?.active === false &&
              r.gameState.reflexRound.tappedOrder.length === 10
          );
          const finalReflex = (kcRoom.gameState as KingsCupState).reflexRound!;
          expect(finalReflex.loserId).toBeTruthy();
          expect(kcRoom.players.reduce((acc, p) => acc + p.sips, 0)).toBeGreaterThan(beforeTotalSips);
          testedReflex10 = true;
          break;
        }

        // Complete sub-actions if needed and resolve turn
        if (drawnGs.requiresTargetPick) {
          const target = clients.find((c) => c.playerId !== drawer.playerId)!;
          drawer.send({
            type: 'game:action',
            action: { gameId: 'kings_cup', type: 'pick_target', targetPlayerId: target.playerId }
          });
          kcRoom = await waitAllRoomVersion(
            clients,
            kcRoom.stateVersion + 1,
            (r) => r.gameState?.gameId === 'kings_cup' && !r.gameState.requiresTargetPick
          );
        }
        if ((kcRoom.gameState as KingsCupState).requiresRuleInput) {
          drawer.send({
            type: 'game:action',
            action: { gameId: 'kings_cup', type: 'add_rule', ruleText: 'Nâng ly bằng tay trái' }
          });
          kcRoom = await waitAllRoomVersion(
            clients,
            kcRoom.stateVersion + 1,
            (r) => r.gameState?.gameId === 'kings_cup' && !r.gameState.requiresRuleInput
          );
        }

        drawer.send({ type: 'game:action', action: { gameId: 'kings_cup', type: 'resolve_turn' } });
        kcRoom = await waitAllRoomVersion(clients, kcRoom.stateVersion + 1);
      }
    }
    expect(testedReflex10).toBe(true);

    // 5. Game 2: Thật Hay Thách (truth_or_dare)
    host.send({ type: 'host:start_game', gameId: 'truth_or_dare', options: { intensity: 'spicy' } });
    let todRoom = await waitAllRoomVersion(
      clients,
      kcRoom.stateVersion + 1,
      (r) => r.phase === 'playing' && r.activeGameId === 'truth_or_dare'
    );
    const todActor =
      clients.find((c) => c.playerId === todRoom.gameState?.turnPlayerId) ?? host;
    todActor.send({
      type: 'game:action',
      action: { gameId: 'truth_or_dare', type: 'choose_mode', mode: 'truth' }
    });
    todRoom = await waitAllRoomVersion(
      clients,
      todRoom.stateVersion + 1,
      (r) => r.gameState?.gameId === 'truth_or_dare' && r.gameState.currentPrompt !== null
    );
    const sipsBeforeTod = todRoom.players.find((p) => p.id === todActor.playerId)!.sips;
    todActor.send({
      type: 'game:action',
      action: { gameId: 'truth_or_dare', type: 'resolve', outcome: 'drank_penalty' }
    });
    todRoom = await waitAllRoomVersion(
      clients,
      todRoom.stateVersion + 1,
      (r) =>
        r.gameState?.gameId === 'truth_or_dare' &&
        r.gameState.currentPrompt === null &&
        r.gameState.round === 2
    );
    expect(todRoom.players.find((p) => p.id === todActor.playerId)!.sips).toBe(sipsBeforeTod + 2);

    // 6. Game 3: Ai Là Người...? (most_likely) — all 10 vote simultaneously -> reveal -> next_prompt
    host.send({ type: 'host:start_game', gameId: 'most_likely' });
    let mlRoom = await waitAllRoomVersion(
      clients,
      todRoom.stateVersion + 1,
      (r) => r.phase === 'playing' && r.activeGameId === 'most_likely'
    );

    const targetWinner = guests[4];
    const targetBefore = mlRoom.players.find((p) => p.id === targetWinner.playerId)!.sips;
    const mlPreVoteVer = mlRoom.stateVersion;

    for (let i = 0; i < clients.length; i += 1) {
      const targetId = i < 7 ? targetWinner.playerId : guests[0].playerId;
      clients[i].send({
        type: 'game:action',
        action: { gameId: 'most_likely', type: 'cast_vote', targetPlayerId: targetId }
      });
    }
    mlRoom = await waitAllRoomVersion(
      clients,
      mlPreVoteVer + 1,
      (r) => r.gameState?.gameId === 'most_likely' && r.gameState.votedPlayerIds.length === 10
    );
    expect(mlRoom.gameState?.gameId === 'most_likely' && mlRoom.gameState.revealedVotes).toBeNull();

    const mlLeader =
      clients.find((c) => c.playerId === mlRoom.gameState?.turnPlayerId) ?? host;
    mlLeader.send({ type: 'game:action', action: { gameId: 'most_likely', type: 'reveal_votes' } });
    mlRoom = await waitAllRoomVersion(
      clients,
      mlRoom.stateVersion + 1,
      (r) => r.gameState?.gameId === 'most_likely' && r.gameState.revealed === true
    );
    expect(mlRoom.gameState?.gameId === 'most_likely' && mlRoom.gameState.winnerIds).toEqual([
      targetWinner.playerId
    ]);
    expect(mlRoom.players.find((p) => p.id === targetWinner.playerId)!.sips).toBe(targetBefore + 1);

    mlLeader.send({ type: 'game:action', action: { gameId: 'most_likely', type: 'next_prompt' } });
    mlRoom = await waitAllRoomVersion(
      clients,
      mlRoom.stateVersion + 1,
      (r) => r.gameState?.gameId === 'most_likely' && r.gameState.round === 2 && !r.gameState.revealed
    );

    // 7. Game 4: Tôi Chưa Từng... (never_have_i_ever) — all 10 respond simultaneously -> next_prompt
    host.send({ type: 'host:start_game', gameId: 'never_have_i_ever' });
    let nhieRoom = await waitAllRoomVersion(
      clients,
      mlRoom.stateVersion + 1,
      (r) => r.phase === 'playing' && r.activeGameId === 'never_have_i_ever'
    );

    const nhiePreVer = nhieRoom.stateVersion;
    for (let i = 0; i < clients.length; i += 1) {
      clients[i].send({
        type: 'game:action',
        action: {
          gameId: 'never_have_i_ever',
          type: 'respond',
          choice: i % 2 === 0 ? 'drank' : 'safe'
        }
      });
    }
    nhieRoom = await waitAllRoomVersion(
      clients,
      nhiePreVer + 1,
      (r) =>
        r.gameState?.gameId === 'never_have_i_ever' &&
        Object.keys(r.gameState.responsesByPlayerId).length === 10
    );

    const nhieLeader =
      clients.find((c) => c.playerId === nhieRoom.gameState?.turnPlayerId) ?? host;
    nhieLeader.send({
      type: 'game:action',
      action: { gameId: 'never_have_i_ever', type: 'next_prompt' }
    });
    nhieRoom = await waitAllRoomVersion(
      clients,
      nhieRoom.stateVersion + 1,
      (r) =>
        r.gameState?.gameId === 'never_have_i_ever' &&
        r.gameState.round === 2 &&
        Object.keys(r.gameState.responsesByPlayerId).length === 0
    );

    // 8. Game 5: Gián Điệp Bàn Nhậu (undercover_spy) — verify per-socket secret isolation + 10-client vote
    host.send({ type: 'host:start_game', gameId: 'undercover_spy', options: { spyCount: 2 } });
    const spyRoom = await waitAllRoomVersion(
      clients,
      nhieRoom.stateVersion + 1,
      (r) => r.phase === 'playing' && r.activeGameId === 'undercover_spy'
    );

    const wordsByPlayer = new Map<string, string[]>();
    for (const c of clients) {
      const gs = c.latestRoom?.gameState;
      expect(gs?.gameId).toBe('undercover_spy');
      if (gs?.gameId === 'undercover_spy') {
        expect(gs.mySecret?.word).toBeTruthy();
        expect(gs.mySecret?.role).toBeUndefined();
        expect(gs.revealedSummary).toBeNull();
        const arr = wordsByPlayer.get(gs.mySecret!.word) ?? [];
        arr.push(c.playerId);
        wordsByPlayer.set(gs.mySecret!.word, arr);
      }
    }
    expect(wordsByPlayer.size).toBe(2);
    const spyGroup = Array.from(wordsByPlayer.values()).find((ids) => ids.length === 2)!;
    const civGroup = Array.from(wordsByPlayer.values()).find((ids) => ids.length === 8)!;
    expect(spyGroup).toHaveLength(2);
    expect(civGroup).toHaveLength(8);

    host.send({ type: 'game:action', action: { gameId: 'undercover_spy', type: 'open_voting' } });
    const spyVotingRoom = await waitAllRoomVersion(
      clients,
      spyRoom.stateVersion + 1,
      (r) => r.gameState?.gameId === 'undercover_spy' && r.gameState.stage === 'voting'
    );

    const preSpyVoteVer = spyVotingRoom.stateVersion;
    for (const c of clients) {
      const targetId = c.playerId === spyGroup[0] ? civGroup[0] : spyGroup[0];
      c.send({
        type: 'game:action',
        action: { gameId: 'undercover_spy', type: 'cast_vote', targetPlayerId: targetId }
      });
    }
    const afterSpyVotes = await waitAllRoomVersion(
      clients,
      preSpyVoteVer + 1,
      (r) => r.gameState?.gameId === 'undercover_spy' && r.gameState.votedPlayerIds.length === 10
    );

    host.send({ type: 'game:action', action: { gameId: 'undercover_spy', type: 'reveal_votes' } });
    const afterSpyReveal = await waitAllRoomVersion(
      clients,
      afterSpyVotes.stateVersion + 1,
      (r) => r.gameState?.gameId === 'undercover_spy' && r.gameState.stage === 'reveal'
    );
    expect(
      afterSpyReveal.gameState?.gameId === 'undercover_spy' &&
        afterSpyReveal.gameState.lastEliminated?.playerId
    ).toBe(spyGroup[0]);

    // 9. Game 6: Tâm Sự Đêm Khuya (deep_talk)
    host.send({ type: 'host:start_game', gameId: 'deep_talk', options: { topic: 'friendship' } });
    const dtRoom = await waitAllRoomVersion(
      clients,
      afterSpyReveal.stateVersion + 1,
      (r) => r.phase === 'playing' && r.activeGameId === 'deep_talk'
    );
    const dtLeader =
      clients.find((c) => c.playerId === dtRoom.gameState?.turnPlayerId) ?? host;
    dtLeader.send({ type: 'game:action', action: { gameId: 'deep_talk', type: 'next_card' } });
    const dtRound2 = await waitAllRoomVersion(
      clients,
      dtRoom.stateVersion + 1,
      (r) => r.gameState?.gameId === 'deep_talk' && r.gameState.round === 2
    );

    // Return to lobby
    host.send({ type: 'host:end_to_lobby' });
    const lobbyRoom = await waitAllRoomVersion(
      clients,
      dtRound2.stateVersion + 1,
      (r) => r.phase === 'lobby' && r.activeGameId === null
    );

    // 8. Reconnect recovery: close 1 guest socket, verify connected:false, then rejoin with same token
    const droppedGuest = guests[5];
    const droppedSaved = {
      playerId: droppedGuest.playerId,
      sessionToken: droppedGuest.sessionToken,
      nickname: droppedGuest.nickname
    };
    const activeNine = clients.filter((c) => c !== droppedGuest);
    await droppedGuest.close();

    const afterDrop = await waitAllRoomVersion(
      activeNine,
      lobbyRoom.stateVersion + 1,
      (r) => r.players.find((p) => p.id === droppedSaved.playerId)?.connected === false
    );

    const rejoinedGuest = await openWsClient(wsUrl, droppedSaved.nickname);
    openHandles.push(rejoinedGuest);
    rejoinedGuest.send({
      type: 'room:rejoin',
      roomCode: created.roomCode,
      playerId: droppedSaved.playerId,
      sessionToken: droppedSaved.sessionToken
    });
    await rejoinedGuest.waitFor('room:welcome', (m) => m.playerId === droppedSaved.playerId);

    const activeTen = [...activeNine, rejoinedGuest];
    const afterRejoin = await waitAllRoomVersion(
      activeTen,
      afterDrop.stateVersion + 1,
      (r) =>
        r.players.length === 10 &&
        r.players.find((p) => p.id === droppedSaved.playerId)?.connected === true
    );

    // 9. Host failover: host sends room:leave -> next earliest connected player (guests[0]) becomes host
    host.send({ type: 'room:leave' });
    const remainingNine = activeTen.filter((c) => c !== host);
    const afterLeave = await waitAllRoomVersion(
      remainingNine,
      afterRejoin.stateVersion + 1,
      (r) => r.players.length === 9 && r.players.some((p) => p.isHost)
    );
    const newHost = afterLeave.players.find((p) => p.isHost)!;
    expect(newHost.id).toBe(guests[0].playerId);

    // 10. Zero error messages across all clients
    for (const c of [...clients, rejoinedGuest]) {
      expect(c.errors).toEqual([]);
    }
  });
});

describe('Serverless HTTP Mode & Cache-Control Verification (Vercel Compatible)', () => {
  let started: StartedServer;
  let baseUrl: string;

  beforeAll(async () => {
    started = await startServer(0, '127.0.0.1', {
      isServerless: true,
      disablePersistence: true,
      reflexBeatMs: 25
    });
    baseUrl = `http://127.0.0.1:${started.port}`;
  });

  afterAll(async () => {
    await started.close();
  });

  it('serves no-store cache headers, handles HTTP join/state/message, and isolates undercover_spy secrets per token', async () => {
    const configRes = await fetch(`${baseUrl}/api/config`);
    expect(configRes.status).toBe(200);
    expect(configRes.headers.get('cache-control')).toContain('no-store');
    expect(await configRes.json()).toEqual({
      transport: 'http',
      storage: 'memory'
    });

    const healthRes = await fetch(`${baseUrl}/health`);
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('cache-control')).toContain('no-store');
    const health = (await healthRes.json()) as { mode: string; ok: boolean };
    expect(health.ok).toBe(true);
    expect(health.mode).toBe('serverless-http');

    // Create room + 2 HTTP guests
    const createRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'HostHTTP', avatarId: 'crown' })
    });
    expect(createRes.status).toBe(201);
    const host = (await createRes.json()) as {
      roomCode: string;
      playerId: string;
      sessionToken: string;
    };

    const g1Res = await fetch(`${baseUrl}/api/rooms/${host.roomCode}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'Guest1', avatarId: 'beer' })
    });
    expect(g1Res.status).toBe(201);
    const g1 = (await g1Res.json()) as { playerId: string; sessionToken: string };

    const g2Res = await fetch(`${baseUrl}/api/rooms/${host.roomCode}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'Guest2', avatarId: 'flame' })
    });
    expect(g2Res.status).toBe(201);
    const g2 = (await g2Res.json()) as { playerId: string; sessionToken: string };

    // Unauthorized state poll must return 401
    const badAuth = await fetch(`${baseUrl}/api/rooms/${host.roomCode}/state`, {
      headers: { 'x-player-id': host.playerId, 'x-session-token': 'wrong-token' }
    });
    expect(badAuth.status).toBe(401);

    // Host starts undercover_spy over HTTP
    const startRes = await fetch(`${baseUrl}/api/rooms/${host.roomCode}/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-player-id': host.playerId,
        'x-session-token': host.sessionToken
      },
      body: JSON.stringify({
        type: 'host:start_game',
        gameId: 'undercover_spy',
        options: { spyCount: 1 }
      })
    });
    expect(startRes.status).toBe(200);

    // Poll /state for each player and verify secret words split 2 civilians vs 1 spy
    const polledWords: string[] = [];
    for (const p of [host, g1, g2]) {
      const stateRes = await fetch(`${baseUrl}/api/rooms/${host.roomCode}/state`, {
        headers: {
          'x-player-id': p.playerId,
          'x-session-token': p.sessionToken
        }
      });
      expect(stateRes.status).toBe(200);
      const data = (await stateRes.json()) as {
        unchanged: boolean;
        room: RoomSnapshot;
      };
      expect(data.unchanged).toBe(false);
      expect(data.room.gameState?.gameId).toBe('undercover_spy');
      if (data.room.gameState?.gameId === 'undercover_spy') {
        expect(data.room.gameState.mySecret?.word).toBeTruthy();
        expect(data.room.gameState.mySecret?.role).toBeUndefined();
        expect(data.room.gameState.revealedSummary).toBeNull();
        polledWords.push(data.room.gameState.mySecret!.word);
      }

      // Polling again with matching since=stateVersion returns unchanged:true
      const unchangedRes = await fetch(
        `${baseUrl}/api/rooms/${host.roomCode}/state?since=${data.room.stateVersion}`,
        {
          headers: {
            'x-player-id': p.playerId,
            'x-session-token': p.sessionToken
          }
        }
      );
      const unchangedData = (await unchangedRes.json()) as { unchanged: boolean };
      expect(unchangedData.unchanged).toBe(true);
    }

    expect(new Set(polledWords).size).toBe(2);
  });
});

describe('Multi-Instance Serverless Concurrency & Persistence Resilience', () => {
  let instanceA: StartedServer;
  let instanceB: StartedServer;
  const sharedAdapter = new InMemoryCasAdapter();

  beforeAll(async () => {
    instanceA = await startServer(0, '127.0.0.1', {
      persistence: sharedAdapter,
      isServerless: true
    });
    instanceB = await startServer(0, '127.0.0.1', {
      persistence: sharedAdapter,
      isServerless: true
    });
  });

  afterAll(async () => {
    await Promise.all([instanceA.close(), instanceB.close()]);
  });

  it('prevents lost updates across 10 concurrent players split across 2 serverless instances and returns 503 on transient outage', async () => {
    const urlA = `http://127.0.0.1:${instanceA.port}`;
    const urlB = `http://127.0.0.1:${instanceB.port}`;

    // Host creates room on Instance A
    const createRes = await fetch(`${urlA}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'HostCas', avatarId: 'crown' })
    });
    expect(createRes.status).toBe(201);
    const host = (await createRes.json()) as {
      roomCode: string;
      playerId: string;
      sessionToken: string;
    };

    // 9 guests join simultaneously across Instance A and Instance B
    const joinPromises = Array.from({ length: 9 }, (_, i) => {
      const targetUrl = i % 2 === 0 ? urlB : urlA;
      return fetch(`${targetUrl}/api/rooms/${host.roomCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: `Player${i + 2}`,
          avatarId: 'beer'
        })
      }).then(async (res) => {
        expect(res.status).toBe(201);
        return (await res.json()) as { playerId: string; sessionToken: string };
      });
    });

    const joinedGuests = await Promise.all(joinPromises);
    const allPlayers = [host, ...joinedGuests];

    // Verify all 10 players are present when queried from Instance B
    const stateCheckRes = await fetch(`${urlB}/api/rooms/${host.roomCode}/state`, {
      headers: {
        'x-player-id': host.playerId,
        'x-session-token': host.sessionToken
      }
    });
    expect(stateCheckRes.status).toBe(200);
    const stateCheck = (await stateCheckRes.json()) as { room: RoomSnapshot };
    expect(stateCheck.room.players).toHaveLength(10);

    // Host starts most_likely on Instance A
    const startRes = await fetch(`${urlA}/api/rooms/${host.roomCode}/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-player-id': host.playerId,
        'x-session-token': host.sessionToken
      },
      body: JSON.stringify({
        type: 'host:start_game',
        gameId: 'most_likely'
      })
    });
    expect(startRes.status).toBe(200);

    // All 10 players cast votes concurrently across Instance A and Instance B
    const votePromises = allPlayers.map((p, idx) => {
      const targetUrl = idx % 2 === 0 ? urlA : urlB;
      return fetch(`${targetUrl}/api/rooms/${host.roomCode}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-player-id': p.playerId,
          'x-session-token': p.sessionToken
        },
        body: JSON.stringify({
          type: 'game:action',
          action: {
            gameId: 'most_likely',
            type: 'cast_vote',
            targetPlayerId: host.playerId
          }
        })
      }).then((res) => {
        expect(res.status).toBe(200);
      });
    });
    await Promise.all(votePromises);

    const afterVotesRes = await fetch(`${urlB}/api/rooms/${host.roomCode}/state`, {
      headers: {
        'x-player-id': host.playerId,
        'x-session-token': host.sessionToken
      }
    });
    expect(afterVotesRes.status).toBe(200);
    const afterVotes = (await afterVotesRes.json()) as { room: RoomSnapshot };
    expect(afterVotes.room.gameState?.gameId).toBe('most_likely');
    if (afterVotes.room.gameState?.gameId === 'most_likely') {
      expect(afterVotes.room.gameState.votedPlayerIds).toHaveLength(10);
    }

    // Simulate transient Redis outage -> MUST return 503 STORAGE_UNAVAILABLE, NOT 404
    sharedAdapter.simulateFailure.load = true;
    const outageRes = await fetch(`${urlB}/api/rooms/${host.roomCode}/state`, {
      headers: {
        'x-player-id': host.playerId,
        'x-session-token': host.sessionToken
      }
    });
    expect(outageRes.status).toBe(503);
    const outageBody = (await outageRes.json()) as { code: string };
    expect(outageBody.code).toBe('STORAGE_UNAVAILABLE');

    // Recover from Redis outage -> room state and all 10 players remain intact
    sharedAdapter.simulateFailure.load = false;
    const recoveredRes = await fetch(`${urlB}/api/rooms/${host.roomCode}/state`, {
      headers: {
        'x-player-id': host.playerId,
        'x-session-token': host.sessionToken
      }
    });
    expect(recoveredRes.status).toBe(200);
    const recoveredData = (await recoveredRes.json()) as { room: RoomSnapshot };
    expect(recoveredData.room.players).toHaveLength(10);
  });
});
