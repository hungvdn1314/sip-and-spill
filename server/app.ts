import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import express, { type Express, type Request, type Response } from 'express';
import type { ClientMessage } from '../shared/protocol';
import { PersistenceUnavailableError } from './persistence';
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

type AuthMutationResult =
  | { ok: false; status: number; body: Record<string, unknown> }
  | { ok: true; playerId: string; sessionToken: string; room: unknown };

interface MessageHttpResult {
  status: number;
  body: Record<string, unknown>;
}

function asyncRoute(
  handler: (req: Request, res: Response) => Promise<void>
): (req: Request, res: Response) => void {
  return (req, res) => {
    void handler(req, res).catch((err: unknown) => {
      if (res.headersSent) {
        return;
      }
      if (err instanceof PersistenceUnavailableError) {
        res.status(503).json({
          code: 'STORAGE_UNAVAILABLE',
          message: err.message
        });
        return;
      }
      console.error('[API] Unhandled route error:', err);
      res.status(500).json({
        code: 'STORAGE_UNAVAILABLE',
        message: 'Lỗi máy chủ tạm thời, vui lòng thử lại.'
      });
    });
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
    const storage = roomStore.getStorageName();
    const payload: Record<string, unknown> = {
      ok: true,
      mode: roomStore.isServerlessMode() ? 'serverless-http' : 'node-ws',
      storage,
      roomsCount: roomStore.getRoomsCount(),
      uptimeSeconds: Math.floor(process.uptime())
    };
    if (roomStore.isServerlessMode() && storage === 'memory') {
      payload.storageWarning =
        'Đang chạy chế độ serverless nhưng chưa cấu hình Upstash Redis; phòng có thể mất khi instance ngủ.';
    }
    res.status(200).json(payload);
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    const storage = roomStore.getStorageName();
    const payload: {
      transport: 'http' | 'ws';
      storage: string;
      storageWarning?: string;
    } = {
      transport: roomStore.isServerlessMode() ? 'http' : 'ws',
      storage
    };
    if (Boolean(process.env.VERCEL) && storage === 'memory') {
      payload.storageWarning =
        'Máy chủ đang dùng bộ nhớ tạm (chưa cấu hình Upstash Redis). Phòng chơi có thể mất khi serverless tự ngủ.';
    }
    res.status(200).json(payload);
  });

  app.post(
    '/api/rooms',
    asyncRoute(async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as { nickname?: unknown; avatarId?: unknown };
      const result = await roomStore.createRoomPersistent(body.nickname, body.avatarId);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      res.status(201).json({
        roomCode: result.roomCode,
        playerId: result.playerId,
        sessionToken: result.sessionToken,
        room: result.room
      });
    })
  );

  app.get(
    '/api/rooms/:code',
    asyncRoute(async (req: Request, res: Response) => {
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
    })
  );

  app.post(
    '/api/rooms/:code/join',
    asyncRoute(async (req: Request, res: Response) => {
      const rawCode = getParam(req, 'code');
      const body = (req.body ?? {}) as { nickname?: unknown; avatarId?: unknown };

      const outcome = await roomStore.runAtomicMutation<AuthMutationResult>(rawCode, () => {
        const result = roomStore.joinRoom(rawCode, body.nickname, body.avatarId);
        if (!result.ok) {
          const status = result.code === 'ROOM_NOT_FOUND' ? 404 : 400;
          return {
            shouldPersist: false,
            result: {
              ok: false,
              status,
              body: { code: result.code, message: result.message }
            }
          };
        }
        return {
          shouldPersist: true,
          result: {
            ok: true,
            playerId: result.playerId,
            sessionToken: result.sessionToken,
            room: result.room
          }
        };
      });

      if (!outcome.ok) {
        res.status(outcome.status).json(outcome.body);
        return;
      }

      await roomStore.recordPresenceHeartbeat(rawCode, outcome.playerId);
      res.status(201).json({
        playerId: outcome.playerId,
        sessionToken: outcome.sessionToken,
        room: outcome.room
      });
    })
  );

  app.post(
    '/api/rooms/:code/rejoin',
    asyncRoute(async (req: Request, res: Response) => {
      const rawCode = getParam(req, 'code');
      const body = (req.body ?? {}) as { playerId?: unknown; sessionToken?: unknown };
      if (typeof body.playerId !== 'string' || typeof body.sessionToken !== 'string') {
        res.status(400).json({
          code: 'INVALID_MESSAGE',
          message: 'Thông tin khôi phục phiên không hợp lệ.'
        });
        return;
      }

      const pid = body.playerId;
      const tok = body.sessionToken;

      const outcome = await roomStore.runAtomicMutation<AuthMutationResult>(rawCode, () => {
        const result = roomStore.rejoinRoom(rawCode, pid, tok);
        if (!result.ok) {
          const status =
            result.code === 'ROOM_NOT_FOUND'
              ? 404
              : result.code === 'SESSION_EXPIRED'
                ? 401
                : 400;
          return {
            shouldPersist: false,
            result: {
              ok: false,
              status,
              body: { code: result.code, message: result.message }
            }
          };
        }
        return {
          shouldPersist: true,
          result: {
            ok: true,
            playerId: result.playerId,
            sessionToken: result.sessionToken,
            room: result.room
          }
        };
      });

      if (!outcome.ok) {
        res.status(outcome.status).json(outcome.body);
        return;
      }

      await roomStore.recordPresenceHeartbeat(rawCode, outcome.playerId);
      res.status(200).json({
        playerId: outcome.playerId,
        sessionToken: outcome.sessionToken,
        room: outcome.room
      });
    })
  );

  app.get(
    '/api/rooms/:code/state',
    asyncRoute(async (req: Request, res: Response) => {
      const rawCode = getParam(req, 'code');
      const { playerId, sessionToken } = getAuthHeaders(req);

      const polled = await roomStore.pollRoomStateServerless(
        rawCode,
        playerId || null,
        sessionToken || null
      );

      if (polled.status === 'not_found') {
        res.status(404).json({
          code: 'ROOM_NOT_FOUND',
          message: 'Bàn tiệc này không còn hoạt động.'
        });
        return;
      }
      if (polled.status === 'unauthorized') {
        res.status(401).json({
          code: 'SESSION_EXPIRED',
          message: 'Phiên kết nối không còn hợp lệ, hãy tham gia lại.'
        });
        return;
      }

      const sinceRaw = typeof req.query.since === 'string' ? Number(req.query.since) : NaN;
      const lastCheersId =
        typeof req.query.lastCheersId === 'string' ? req.query.lastCheersId : '';
      const lastReactionId =
        typeof req.query.lastReactionId === 'string' ? req.query.lastReactionId : '';
      const lastPickerId =
        typeof req.query.lastPickerId === 'string' ? req.query.lastPickerId : '';

      if (
        Number.isFinite(sinceRaw) &&
        sinceRaw === polled.room.stateVersion &&
        (!polled.latestCheers || polled.latestCheers.id === lastCheersId) &&
        (!polled.latestReaction || polled.latestReaction.id === lastReactionId) &&
        (!polled.latestPicker || polled.latestPicker.id === lastPickerId)
      ) {
        res.status(200).json({
          unchanged: true,
          stateVersion: polled.room.stateVersion,
          latestCheers: polled.latestCheers,
          latestReaction: polled.latestReaction,
          latestPicker: polled.latestPicker
        });
        return;
      }

      res.status(200).json({
        unchanged: false,
        room: polled.room,
        latestCheers: polled.latestCheers,
        latestReaction: polled.latestReaction,
        latestPicker: polled.latestPicker
      });
    })
  );

  app.post(
    '/api/rooms/:code/message',
    asyncRoute(async (req: Request, res: Response) => {
      const rawCode = getParam(req, 'code');
      const { playerId, sessionToken } = getAuthHeaders(req);
      const msg = req.body as ClientMessage | undefined;

      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
        res.status(400).json({
          code: 'INVALID_MESSAGE',
          message: 'Thiếu loại thông điệp hợp lệ.'
        });
        return;
      }

      if (msg.type === 'ping') {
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
        if (
          !playerId ||
          !sessionToken ||
          !roomStore.validatePlayerSession(rawCode, playerId, sessionToken)
        ) {
          res.status(401).json({
            code: 'SESSION_EXPIRED',
            message: 'Phiên kết nối không còn hợp lệ, hãy tham gia lại.'
          });
          return;
        }
        await roomStore.recordPresenceHeartbeat(rawCode, playerId);
        res.status(200).json({ ok: true });
        return;
      }

      const outcome = await roomStore.runAtomicMutation<MessageHttpResult>(rawCode, () => {
        if (!roomStore.getRoomInfo(rawCode).exists) {
          return {
            shouldPersist: false,
            result: {
              status: 404,
              body: {
                code: 'ROOM_NOT_FOUND',
                message: 'Bàn tiệc này không còn hoạt động.'
              }
            }
          };
        }

        if (
          !playerId ||
          !sessionToken ||
          !roomStore.validatePlayerSession(rawCode, playerId, sessionToken)
        ) {
          return {
            shouldPersist: false,
            result: {
              status: 401,
              body: {
                code: 'SESSION_EXPIRED',
                message: 'Phiên kết nối không còn hợp lệ, hãy tham gia lại.'
              }
            }
          };
        }

        const presence = roomStore.touchPlayerPresence(rawCode, playerId);

        if (msg.type === 'room:leave') {
          const updated = roomStore.leaveRoom(rawCode, playerId);
          return {
            shouldPersist: true,
            result: { status: 200, body: { ok: true, room: updated } }
          };
        }

        if (msg.type === 'party:cheers') {
          const result = roomStore.partyCheers(
            rawCode,
            playerId,
            typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId : undefined
          );
          if (!result.ok) {
            return {
              shouldPersist: presence.changed,
              result: {
                status: 400,
                body: { code: result.code, message: result.message }
              }
            };
          }
          return {
            shouldPersist: true,
            result: {
              status: 200,
              body: { ok: true, room: result.room, cheers: result.cheers }
            }
          };
        }

        if (msg.type === 'party:react') {
          const result = roomStore.partyReact(rawCode, playerId, msg.kind);
          if (!result.ok) {
            return {
              shouldPersist: presence.changed,
              result: {
                status: result.code === 'RATE_LIMITED' ? 429 : 400,
                body: { code: result.code, message: result.message }
              }
            };
          }
          return {
            shouldPersist: true,
            result: {
              status: 200,
              body: { ok: true, room: result.room, reaction: result.reaction }
            }
          };
        }

        if (msg.type === 'party:spin_picker') {
          const result = roomStore.partySpinPicker(rawCode, playerId, msg.reason, msg.power);
          if (!result.ok) {
            return {
              shouldPersist: presence.changed,
              result: {
                status: 400,
                body: { code: result.code, message: result.message }
              }
            };
          }
          return {
            shouldPersist: true,
            result: {
              status: 200,
              body: { ok: true, room: result.room, picker: result.picker }
            }
          };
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
          case 'party:set_non_alcoholic':
            result = roomStore.partySetNonAlcoholic(rawCode, playerId, msg.nonAlcoholic);
            break;
          case 'party:submit_joke':
            result = roomStore.partySubmitInsideJoke(
              rawCode,
              playerId,
              msg.targetGame,
              msg.text,
              msg.todMode
            );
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
              return {
                shouldPersist: presence.changed,
                result: {
                  status: 400,
                  body: {
                    code: 'INVALID_MESSAGE',
                    message: 'Thiếu ID người chơi cần mời ra.'
                  }
                }
              };
            }
            result = roomStore.hostKick(rawCode, playerId, msg.targetPlayerId);
            break;
          case 'host:transfer_host':
            if (typeof msg.targetPlayerId !== 'string') {
              return {
                shouldPersist: presence.changed,
                result: {
                  status: 400,
                  body: {
                    code: 'INVALID_MESSAGE',
                    message: 'Thiếu ID người nhận quyền chủ phòng.'
                  }
                }
              };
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
              return {
                shouldPersist: presence.changed,
                result: {
                  status: 400,
                  body: {
                    code: 'INVALID_MESSAGE',
                    message: 'Hành động trò chơi không hợp lệ.'
                  }
                }
              };
            }
            result = roomStore.applyGameAction(rawCode, playerId, msg.action);
            break;
          default:
            return {
              shouldPersist: presence.changed,
              result: {
                status: 400,
                body: {
                  code: 'INVALID_MESSAGE',
                  message: 'Lệnh không được hỗ trợ.'
                }
              }
            };
        }

        if (!result.ok) {
          const status = result.code === 'UNAUTHORIZED' ? 403 : 400;
          return {
            shouldPersist: presence.changed,
            result: {
              status,
              body: { code: result.code, message: result.message }
            }
          };
        }

        return {
          shouldPersist: presence.changed || result.changed !== false,
          result: { status: 200, body: { ok: true, room: result.room } }
        };
      });

      if (outcome.status === 200 && playerId && msg.type !== 'room:leave') {
        await roomStore.recordPresenceHeartbeat(rawCode, playerId);
      }

      res.status(outcome.status).json(outcome.body);
    })
  );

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
