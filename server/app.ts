import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import express, { type Express, type Request, type Response } from 'express';
import type { ClientMessage } from '../shared/protocol';
import { RoomStore, type RoomStoreOptions } from './roomStore';
import { attachWsHub, type WsHubHandle } from './wsHub';

function resolveClientDir(): string {
  const fromCompiled = path.resolve(__dirname, '../client');
  const fromCwd = path.resolve(process.cwd(), 'dist/client');

  if (fs.existsSync(path.join(fromCompiled, 'index.html'))) {
    return fromCompiled;
  }
  if (fs.existsSync(path.join(fromCwd, 'index.html'))) {
    return fromCwd;
  }
  if (fs.existsSync(fromCompiled)) {
    return fromCompiled;
  }
  return fromCwd;
}

function getParam(req: Request, name: string): string {
  const val = req.params[name];
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

function getAuthHeaders(req: Request): {
  playerId: string;
  sessionToken: string;
} {
  const rawPid = req.headers['x-player-id'];
  const rawTok = req.headers['x-session-token'];
  return {
    playerId: typeof rawPid === 'string' ? rawPid : '',
    sessionToken: typeof rawTok === 'string' ? rawTok : ''
  };
}

export function createApp(roomStore: RoomStore): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.use(['/api', '/health'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      ok: true,
      mode: roomStore.isServerlessMode() ? 'serverless-http' : 'node-ws',
      storage: roomStore.getStorageName(),
      roomsCount: roomStore.getRoomsCount(),
      uptimeSeconds: Math.floor(process.uptime())
    });
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    res.status(200).json({
      transport: roomStore.isServerlessMode() ? 'http' : 'ws',
      storage: roomStore.getStorageName()
    });
  });

  app.post('/api/rooms', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { nickname?: unknown; avatarId?: unknown };
    const result = roomStore.createRoom(body.nickname, body.avatarId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    await roomStore.persistRoom(result.roomCode);

    res.status(201).json({
      roomCode: result.roomCode,
      playerId: result.playerId,
      sessionToken: result.sessionToken,
      room: result.room
    });
  });

  app.get('/api/rooms/:code', async (req: Request, res: Response) => {
    const rawCode = getParam(req, 'code');
    await roomStore.ensureRoomLoaded(rawCode, {
      forceRefresh: roomStore.isServerlessMode()
    });
    const info = roomStore.getRoomInfo(rawCode);
    if (!info.exists) {
      res.status(404).json({ exists: false });
      return;
    }
    res.status(200).json(info);
  });

  app.post('/api/rooms/:code/join', async (req: Request, res: Response) => {
    const rawCode = getParam(req, 'code');
    await roomStore.ensureRoomLoaded(rawCode, {
      forceRefresh: roomStore.isServerlessMode()
    });

    const body = (req.body ?? {}) as { nickname?: unknown; avatarId?: unknown };
    const result = roomStore.joinRoom(rawCode, body.nickname, body.avatarId);
    if (!result.ok) {
      const status = result.code === 'ROOM_NOT_FOUND' ? 404 : 400;
      res.status(status).json({ code: result.code, message: result.message });
      return;
    }

    await roomStore.persistRoom(rawCode);
    res.status(201).json({
      playerId: result.playerId,
      sessionToken: result.sessionToken,
      room: result.room
    });
  });

  app.post('/api/rooms/:code/rejoin', async (req: Request, res: Response) => {
    const rawCode = getParam(req, 'code');
    await roomStore.ensureRoomLoaded(rawCode, {
      forceRefresh: roomStore.isServerlessMode()
    });

    const body = (req.body ?? {}) as { playerId?: unknown; sessionToken?: unknown };
    if (typeof body.playerId !== 'string' || typeof body.sessionToken !== 'string') {
      res.status(400).json({
        code: 'INVALID_MESSAGE',
        message: 'Thông tin khôi phục phiên không hợp lệ.'
      });
      return;
    }

    const result = roomStore.rejoinRoom(rawCode, body.playerId, body.sessionToken);
    if (!result.ok) {
      const status =
        result.code === 'ROOM_NOT_FOUND'
          ? 404
          : result.code === 'SESSION_EXPIRED'
            ? 401
            : 400;
      res.status(status).json({ code: result.code, message: result.message });
      return;
    }

    await roomStore.persistRoom(rawCode);
    res.status(200).json({
      playerId: result.playerId,
      sessionToken: result.sessionToken,
      room: result.room
    });
  });

  app.get('/api/rooms/:code/state', async (req: Request, res: Response) => {
    const rawCode = getParam(req, 'code');
    const { playerId, sessionToken } = getAuthHeaders(req);

    await roomStore.ensureRoomLoaded(rawCode, {
      forceRefresh: roomStore.isServerlessMode()
    });

    if (!roomStore.getRoomInfo(rawCode).exists) {
      res.status(404).json({
        code: 'ROOM_NOT_FOUND',
        message: 'Bàn tiệc này không còn hoạt động.'
      });
      return;
    }

    if (!playerId || !sessionToken || !roomStore.validatePlayerSession(rawCode, playerId, sessionToken)) {
      res.status(401).json({
        code: 'SESSION_EXPIRED',
        message: 'Phiên kết nối không còn hợp lệ, hãy tham gia lại.'
      });
      return;
    }

    const presence = roomStore.touchPlayerPresence(rawCode, playerId);
    if (presence.changed) {
      await roomStore.persistRoom(rawCode);
    }

    if (!presence.room) {
      res.status(404).json({
        code: 'ROOM_NOT_FOUND',
        message: 'Bàn tiệc này không còn hoạt động.'
      });
      return;
    }

    const sinceRaw = typeof req.query.since === 'string' ? Number(req.query.since) : NaN;
    const lastCheersId =
      typeof req.query.lastCheersId === 'string' ? req.query.lastCheersId : '';

    if (
      Number.isFinite(sinceRaw) &&
      sinceRaw === presence.room.stateVersion &&
      (!presence.latestCheers || presence.latestCheers.id === lastCheersId)
    ) {
      res.status(200).json({
        unchanged: true,
        stateVersion: presence.room.stateVersion,
        latestCheers: presence.latestCheers
      });
      return;
    }

    res.status(200).json({
      unchanged: false,
      room: presence.room,
      latestCheers: presence.latestCheers
    });
  });

  app.post('/api/rooms/:code/message', async (req: Request, res: Response) => {
    const rawCode = getParam(req, 'code');
    const { playerId, sessionToken } = getAuthHeaders(req);

    await roomStore.ensureRoomLoaded(rawCode, {
      forceRefresh: roomStore.isServerlessMode()
    });

    if (!roomStore.getRoomInfo(rawCode).exists) {
      res.status(404).json({
        code: 'ROOM_NOT_FOUND',
        message: 'Bàn tiệc này không còn hoạt động.'
      });
      return;
    }

    if (!playerId || !sessionToken || !roomStore.validatePlayerSession(rawCode, playerId, sessionToken)) {
      res.status(401).json({
        code: 'SESSION_EXPIRED',
        message: 'Phiên kết nối không còn hợp lệ, hãy tham gia lại.'
      });
      return;
    }

    roomStore.touchPlayerPresence(rawCode, playerId);

    const msg = req.body as ClientMessage | undefined;
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
      res.status(400).json({
        code: 'INVALID_MESSAGE',
        message: 'Thiếu loại thông điệp hợp lệ.'
      });
      return;
    }

    if (msg.type === 'room:leave') {
      const updated = roomStore.leaveRoom(rawCode, playerId);
      await roomStore.persistRoom(rawCode);
      res.status(200).json({ ok: true, room: updated });
      return;
    }

    if (msg.type === 'party:cheers') {
      const result = roomStore.partyCheers(
        rawCode,
        playerId,
        typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId : undefined
      );
      if (!result.ok) {
        res.status(400).json({ code: result.code, message: result.message });
        return;
      }
      await roomStore.persistRoom(rawCode);
      res.status(200).json({ ok: true, room: result.room, cheers: result.cheers });
      return;
    }

    let result:
      | { ok: true; room: unknown; changed?: boolean }
      | { ok: false; code: string; message: string };

    switch (msg.type) {
      case 'party:shout':
        result = roomStore.partyShout(rawCode, playerId, msg.message);
        break;
      case 'party:set_mood':
        result = roomStore.partySetMood(rawCode, playerId, msg.mood);
        break;
      case 'party:add_sip':
        result = roomStore.partyAddSip(rawCode, playerId, msg.delta);
        break;
      case 'host:start_game':
        result = roomStore.hostStartGame(rawCode, playerId, msg.gameId, msg.options);
        break;
      case 'host:end_to_lobby':
        result = roomStore.hostEndToLobby(rawCode, playerId);
        break;
      case 'host:replay_game':
        result = roomStore.hostReplayGame(rawCode, playerId);
        break;
      case 'host:next_turn':
        result = roomStore.hostNextTurn(rawCode, playerId);
        break;
      case 'host:kick':
        if (typeof msg.targetPlayerId !== 'string') {
          res.status(400).json({
            code: 'INVALID_MESSAGE',
            message: 'Thiếu ID người chơi cần mời ra.'
          });
          return;
        }
        result = roomStore.hostKick(rawCode, playerId, msg.targetPlayerId);
        break;
      case 'host:transfer_host':
        if (typeof msg.targetPlayerId !== 'string') {
          res.status(400).json({
            code: 'INVALID_MESSAGE',
            message: 'Thiếu ID người nhận quyền chủ phòng.'
          });
          return;
        }
        result = roomStore.hostTransferHost(rawCode, playerId, msg.targetPlayerId);
        break;
      case 'game:action':
        if (
          !msg.action ||
          typeof msg.action !== 'object' ||
          typeof msg.action.gameId !== 'string' ||
          typeof msg.action.type !== 'string'
        ) {
          res.status(400).json({
            code: 'INVALID_MESSAGE',
            message: 'Hành động trò chơi không hợp lệ.'
          });
          return;
        }
        result = roomStore.applyGameAction(rawCode, playerId, msg.action);
        break;
      case 'ping':
        res.status(200).json({ ok: true });
        return;
      default:
        res.status(400).json({
          code: 'INVALID_MESSAGE',
          message: 'Lệnh không được hỗ trợ.'
        });
        return;
    }

    if (!result.ok) {
      const status = result.code === 'UNAUTHORIZED' ? 403 : 400;
      res.status(status).json({ code: result.code, message: result.message });
      return;
    }

    if (result.changed !== false) {
      await roomStore.persistRoom(rawCode);
    }

    res.status(200).json({ ok: true, room: result.room });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found' });
  });

  const clientDir = resolveClientDir();
  const assetsDir = path.join(clientDir, 'assets');
  const indexHtmlPath = path.join(clientDir, 'index.html');

  if (fs.existsSync(assetsDir)) {
    app.use(
      '/assets',
      express.static(assetsDir, {
        maxAge: '1y',
        immutable: true
      })
    );
  }

  if (fs.existsSync(clientDir)) {
    app.use(
      express.static(clientDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        }
      })
    );
  }

  app.get('*', (req: Request, res: Response, next) => {
    if (
      req.path === '/ws' ||
      req.path.startsWith('/ws/') ||
      req.path === '/api' ||
      req.path.startsWith('/api/')
    ) {
      next();
      return;
    }

    if (fs.existsSync(indexHtmlPath)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(indexHtmlPath);
      return;
    }

    res.status(404).json({ error: 'Client build not found' });
  });

  return app;
}

export interface StartedServer {
  app: Express;
  server: http.Server;
  roomStore: RoomStore;
  wsHub: WsHubHandle;
  port: number;
  close: () => Promise<void>;
}

export async function startServer(
  port = Number(process.env.PORT) || 3000,
  host = '0.0.0.0',
  storeOptions?: RoomStoreOptions
): Promise<StartedServer> {
  const roomStore = new RoomStore(storeOptions);
  await roomStore.hydrateFromDisk();
  const app = createApp(roomStore);
  const server = http.createServer(app);
  const wsHub = attachWsHub(server, roomStore);

  await new Promise<void>((resolve, reject) => {
    const onError = (err: Error) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });

  const address = server.address() as AddressInfo | null;
  const boundPort = address ? address.port : port;

  return {
    app,
    server,
    roomStore,
    wsHub,
    port: boundPort,
    close: async () => {
      roomStore.dispose();
      await wsHub.close();
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  };
}
