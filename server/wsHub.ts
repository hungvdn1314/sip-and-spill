import type http from 'node:http';
import { WebSocket, WebSocketServer, type RawData } from 'ws';
import type { ClientMessage, ErrorCode, ServerMessage } from '../shared/protocol';
import type { RoomSnapshot } from '../shared/types';
import { normalizeRoomCode } from '../shared/validation';
import type { RoomStore } from './roomStore';

const RATE_LIMIT_MAX_MSGS = 60;
const RATE_LIMIT_WINDOW_MS = 2000;
const KEEPALIVE_INTERVAL_MS = 25_000;
const ROOM_SWEEP_INTERVAL_MS = 3_600_000;

interface SocketMeta {
  roomCode: string | null;
  playerId: string | null;
  msgTimestamps: number[];
  isAlive: boolean;
}

export interface WsHubHandle {
  wss: WebSocketServer;
  close: () => Promise<void>;
}

export function attachWsHub(
  server: http.Server,
  roomStore: RoomStore
): WsHubHandle {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const metaBySocket = new Map<WebSocket, SocketMeta>();
  const socketsByRoom = new Map<string, Set<WebSocket>>();

  const sendToSocket = (ws: WebSocket, msg: ServerMessage): void => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  const sendError = (
    ws: WebSocket,
    code: ErrorCode,
    message: string
  ): void => {
    sendToSocket(ws, { type: 'error', code, message });
  };

  const broadcastToRoom = (roomCode: string, msg: ServerMessage): void => {
    const sockets = socketsByRoom.get(roomCode);
    if (!sockets) {
      return;
    }
    const payload = JSON.stringify(msg);
    for (const client of sockets) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  };

  const broadcastRoomByCode = (roomCode: string): void => {
    const sockets = socketsByRoom.get(roomCode);
    if (!sockets) {
      return;
    }
    const baseSnapshot = roomStore.getSnapshot(roomCode);
    if (!baseSnapshot) {
      return;
    }

    if (
      baseSnapshot.activeGameId === 'undercover_spy' ||
      baseSnapshot.activeGameId === 'paranoia'
    ) {
      for (const client of sockets) {
        if (client.readyState !== WebSocket.OPEN) {
          continue;
        }
        const meta = metaBySocket.get(client);
        const personalized = meta?.playerId
          ? roomStore.getSnapshotForPlayer(roomCode, meta.playerId)
          : baseSnapshot;
        if (personalized) {
          sendToSocket(client, { type: 'room:state', room: personalized });
        }
      }
      return;
    }

    const payload = JSON.stringify({ type: 'room:state', room: baseSnapshot } satisfies ServerMessage);
    for (const client of sockets) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  };

  roomStore.setAsyncBroadcastHandler((roomCode) => {
    broadcastRoomByCode(roomCode);
  });

  const broadcastState = (room: RoomSnapshot): void => {
    if (
      room.activeGameId === 'undercover_spy' ||
      room.activeGameId === 'paranoia'
    ) {
      broadcastRoomByCode(room.code);
      return;
    }
    broadcastToRoom(room.code, { type: 'room:state', room });
  };

  const unbindSocket = (ws: WebSocket): { roomCode: string; playerId: string } | null => {
    const meta = metaBySocket.get(ws);
    if (!meta || !meta.roomCode || !meta.playerId) {
      return null;
    }
    const prev = { roomCode: meta.roomCode, playerId: meta.playerId };
    const roomSockets = socketsByRoom.get(meta.roomCode);
    if (roomSockets) {
      roomSockets.delete(ws);
      if (roomSockets.size === 0) {
        socketsByRoom.delete(meta.roomCode);
      }
    }
    meta.roomCode = null;
    meta.playerId = null;
    return prev;
  };

  const bindSocket = (
    ws: WebSocket,
    roomCode: string,
    playerId: string
  ): void => {
    // Detach & close any stale socket previously bound to this same player in this room
    const existingSet = socketsByRoom.get(roomCode);
    if (existingSet) {
      for (const other of Array.from(existingSet)) {
        if (other !== ws) {
          const otherMeta = metaBySocket.get(other);
          if (otherMeta && otherMeta.playerId === playerId) {
            unbindSocket(other);
            try {
              other.close(4002, 'Replaced by newer connection');
            } catch {
              // Ignore close error on stale socket
            }
          }
        }
      }
    }

    unbindSocket(ws);

    const meta = metaBySocket.get(ws);
    if (meta) {
      meta.roomCode = roomCode;
      meta.playerId = playerId;
    }

    let roomSockets = socketsByRoom.get(roomCode);
    if (!roomSockets) {
      roomSockets = new Set<WebSocket>();
      socketsByRoom.set(roomCode, roomSockets);
    }
    roomSockets.add(ws);
  };

  const handleDisconnectForMeta = (
    roomCode: string,
    playerId: string
  ): void => {
    const updated = roomStore.handleDisconnect(
      roomCode,
      playerId,
      (failoverRoom) => {
        broadcastState(failoverRoom);
      }
    );
    if (updated) {
      broadcastState(updated);
    }
  };

  const checkRateLimit = (ws: WebSocket): boolean => {
    const meta = metaBySocket.get(ws);
    if (!meta) {
      return false;
    }
    const now = Date.now();
    const cutoff = now - RATE_LIMIT_WINDOW_MS;
    while (meta.msgTimestamps.length > 0 && meta.msgTimestamps[0] <= cutoff) {
      meta.msgTimestamps.shift();
    }
    if (meta.msgTimestamps.length >= RATE_LIMIT_MAX_MSGS) {
      return false;
    }
    meta.msgTimestamps.push(now);
    return true;
  };

  wss.on('connection', (ws: WebSocket) => {
    metaBySocket.set(ws, {
      roomCode: null,
      playerId: null,
      msgTimestamps: [],
      isAlive: true
    });

    ws.on('pong', () => {
      const meta = metaBySocket.get(ws);
      if (meta) {
        meta.isAlive = true;
      }
    });

    ws.on('message', (raw: RawData) => {
      try {
        const metaOnMsg = metaBySocket.get(ws);
        if (metaOnMsg) {
          metaOnMsg.isAlive = true;
        }
        if (!checkRateLimit(ws)) {
        sendError(
          ws,
          'RATE_LIMITED',
          'Bạn thao tác quá nhanh, vui lòng chậm lại một chút.'
        );
        return;
      }

      let parsed: unknown;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        parsed = JSON.parse(text);
      } catch {
        sendError(ws, 'INVALID_MESSAGE', 'Dữ liệu gửi lên không đúng định dạng JSON.');
        return;
      }

      if (!parsed || typeof parsed !== 'object' || typeof (parsed as { type?: unknown }).type !== 'string') {
        sendError(ws, 'INVALID_MESSAGE', 'Thiếu loại thông điệp hợp lệ.');
        return;
      }

      const msg = parsed as ClientMessage;

      if (msg.type === 'ping') {
        sendToSocket(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'room:join') {
        if (typeof msg.roomCode !== 'string') {
          sendError(ws, 'INVALID_MESSAGE', 'Thiếu mã phòng.');
          return;
        }
        const prev = unbindSocket(ws);
        if (prev) {
          handleDisconnectForMeta(prev.roomCode, prev.playerId);
        }

        const res = roomStore.joinRoom(msg.roomCode, msg.nickname, msg.avatarId);
        if (!res.ok) {
          sendError(ws, res.code, res.message);
          return;
        }

        const normalizedCode = normalizeRoomCode(msg.roomCode);
        bindSocket(ws, normalizedCode, res.playerId);
        sendToSocket(ws, {
          type: 'room:welcome',
          playerId: res.playerId,
          sessionToken: res.sessionToken,
          room: res.room
        });
        broadcastState(res.room);
        return;
      }

      if (msg.type === 'room:rejoin') {
        if (
          typeof msg.roomCode !== 'string' ||
          typeof msg.playerId !== 'string' ||
          typeof msg.sessionToken !== 'string'
        ) {
          sendError(ws, 'INVALID_MESSAGE', 'Thông tin khôi phục phiên không hợp lệ.');
          return;
        }

        const prev = unbindSocket(ws);
        if (
          prev &&
          (prev.roomCode !== normalizeRoomCode(msg.roomCode) ||
            prev.playerId !== msg.playerId)
        ) {
          handleDisconnectForMeta(prev.roomCode, prev.playerId);
        }

        const res = roomStore.rejoinRoom(
          msg.roomCode,
          msg.playerId,
          msg.sessionToken
        );
        if (!res.ok) {
          sendError(ws, res.code, res.message);
          return;
        }

        const normalizedCode = normalizeRoomCode(msg.roomCode);
        bindSocket(ws, normalizedCode, res.playerId);
        sendToSocket(ws, {
          type: 'room:welcome',
          playerId: res.playerId,
          sessionToken: res.sessionToken,
          room: res.room
        });
        broadcastState(res.room);
        return;
      }

      const meta = metaBySocket.get(ws);
      if (!meta || !meta.roomCode || !meta.playerId) {
        sendError(ws, 'UNAUTHORIZED', 'Bạn chưa kết nối vào phòng nào.');
        return;
      }

      const { roomCode, playerId } = meta;

      switch (msg.type) {
        case 'room:leave': {
          unbindSocket(ws);
          const updated = roomStore.leaveRoom(roomCode, playerId);
          if (updated) {
            broadcastState(updated);
          }
          return;
        }

        case 'party:cheers': {
          const res = roomStore.partyCheers(
            roomCode,
            playerId,
            typeof msg.targetPlayerId === 'string'
              ? msg.targetPlayerId
              : undefined
          );
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastToRoom(roomCode, {
            type: 'party:cheers_burst',
            cheers: res.cheers
          });
          broadcastState(res.room);
          return;
        }

        case 'party:shout': {
          const res = roomStore.partyShout(roomCode, playerId, msg.message);
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'party:set_mood': {
          const res = roomStore.partySetMood(roomCode, playerId, msg.mood);
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'party:add_sip': {
          const res = roomStore.partyAddSip(roomCode, playerId, msg.delta);
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'party:react': {
          const res = roomStore.partyReact(roomCode, playerId, msg.kind);
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastToRoom(roomCode, {
            type: 'party:reaction_burst',
            reaction: res.reaction
          });
          broadcastState(res.room);
          return;
        }

        case 'party:set_non_alcoholic': {
          const res = roomStore.partySetNonAlcoholic(
            roomCode,
            playerId,
            msg.nonAlcoholic
          );
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'party:submit_joke': {
          const res = roomStore.partySubmitInsideJoke(
            roomCode,
            playerId,
            msg.targetGame,
            msg.text,
            msg.todMode
          );
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'party:spin_picker': {
          const res = roomStore.partySpinPicker(roomCode, playerId, msg.reason, msg.power);
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastToRoom(roomCode, {
            type: 'party:picker_result',
            picker: res.picker
          });
          broadcastState(res.room);
          return;
        }

        case 'host:start_game': {
          const res = roomStore.hostStartGame(
            roomCode,
            playerId,
            msg.gameId,
            msg.options
          );
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'host:end_to_lobby': {
          const res = roomStore.hostEndToLobby(roomCode, playerId);
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'host:replay_game': {
          const res = roomStore.hostReplayGame(roomCode, playerId);
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'host:next_turn': {
          const res = roomStore.hostNextTurn(roomCode, playerId);
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'host:kick': {
          if (typeof msg.targetPlayerId !== 'string') {
            sendError(ws, 'INVALID_MESSAGE', 'Thiếu ID người chơi cần mời ra.');
            return;
          }
          const res = roomStore.hostKick(
            roomCode,
            playerId,
            msg.targetPlayerId
          );
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }

          const roomSockets = socketsByRoom.get(roomCode);
          if (roomSockets) {
            for (const targetWs of Array.from(roomSockets)) {
              const targetMeta = metaBySocket.get(targetWs);
              if (targetMeta && targetMeta.playerId === msg.targetPlayerId) {
                sendToSocket(targetWs, {
                  type: 'room:kicked',
                  reason: 'Bạn đã bị chủ phòng mời rời bàn.'
                });
                unbindSocket(targetWs);
                targetWs.close(4001, 'Kicked by host');
              }
            }
          }

          broadcastState(res.room);
          return;
        }

        case 'host:transfer_host': {
          if (typeof msg.targetPlayerId !== 'string') {
            sendError(ws, 'INVALID_MESSAGE', 'Thiếu ID người nhận quyền chủ phòng.');
            return;
          }
          const res = roomStore.hostTransferHost(
            roomCode,
            playerId,
            msg.targetPlayerId
          );
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          broadcastState(res.room);
          return;
        }

        case 'game:action': {
          if (
            !msg.action ||
            typeof msg.action !== 'object' ||
            typeof msg.action.gameId !== 'string' ||
            typeof msg.action.type !== 'string'
          ) {
            sendError(ws, 'INVALID_MESSAGE', 'Hành động trò chơi không hợp lệ.');
            return;
          }
          const res = roomStore.applyGameAction(
            roomCode,
            playerId,
            msg.action
          );
          if (!res.ok) {
            sendError(ws, res.code, res.message);
            return;
          }
          if (res.changed !== false) {
            broadcastState(res.room);
          }
          return;
        }

        default: {
          sendError(ws, 'INVALID_MESSAGE', 'Lệnh không được hỗ trợ.');
        }
      }
      } catch (err) {
        console.error('[wsHub] Unhandled message error:', err);
        sendError(ws, 'INVALID_MESSAGE', 'Dữ liệu không hợp lệ.');
      }
    });

    ws.on('close', () => {
      const prev = unbindSocket(ws);
      metaBySocket.delete(ws);
      if (prev) {
        handleDisconnectForMeta(prev.roomCode, prev.playerId);
      }
    });

    ws.on('error', () => {
      // Errors are followed by close; avoid unhandled error crashes
    });
  });

  const keepaliveTimer = setInterval(() => {
    for (const client of wss.clients) {
      const meta = metaBySocket.get(client);
      if (meta && !meta.isAlive) {
        client.terminate();
        continue;
      }
      if (meta) {
        meta.isAlive = false;
      }
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      }
    }
  }, KEEPALIVE_INTERVAL_MS);
  keepaliveTimer.unref();

  const sweepTimer = setInterval(() => {
    roomStore.sweepEmptyRooms();
  }, ROOM_SWEEP_INTERVAL_MS);
  sweepTimer.unref();

  return {
    wss,
    close: async () => {
      clearInterval(keepaliveTimer);
      clearInterval(sweepTimer);
      for (const client of wss.clients) {
        client.terminate();
      }
      await new Promise<void>((resolve) => {
        wss.close(() => resolve());
      });
    }
  };
}
