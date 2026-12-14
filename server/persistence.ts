import fs from 'node:fs';
import path from 'node:path';
import type {
  CheersEvent,
  FeedItem,
  GameId,
  GameState,
  Player,
  RoomPhase
} from '../shared/types';
import type { PrivateCard } from './games';

const ROOM_TTL_SECONDS = 24 * 60 * 60;
const KEY_PREFIX = 'sipspill:room:';

export interface PersistedPrivateState {
  kingsCupDeck: PrivateCard[];
  todUsedIds: string[];
  mlDeckQueue: Array<{ id: string; text: string }>;
  mlVotes: Record<string, string>;
  nhieDeckQueue: Array<{ id: string; text: string }>;
  deepTalkUsedIds: string[];
  spySecret: {
    civilianWord: string;
    spyWord: string;
    spyPlayerIds: string[];
    participantIds: string[];
    votes: Record<string, string>;
    usedPairIds: string[];
  } | null;
  reflexStartMs: number | null;
  reflexBeatMs: number;
}

export interface PersistedRoomRecord {
  code: string;
  createdAt: number;
  phase: RoomPhase;
  players: Player[];
  activeGameId: GameId | null;
  gameState: GameState | null;
  feed: FeedItem[];
  stateVersion: number;
  tokensByPlayerId: Record<string, string>;
  cheersCooldownByPlayerId: Record<string, number>;
  lastSeenByPlayerId: Record<string, number>;
  lastCheers: CheersEvent | null;
  emptySince: number | null;
  privateState: PersistedPrivateState;
}

export interface RoomPersistenceAdapter {
  readonly name: 'upstash-redis' | 'file' | 'memory';
  loadRoom(code: string): Promise<PersistedRoomRecord | null>;
  saveRoom(record: PersistedRoomRecord): Promise<void>;
  deleteRoom(code: string): Promise<void>;
  loadAllRooms?(): Promise<PersistedRoomRecord[]>;
}

export class MemoryOnlyAdapter implements RoomPersistenceAdapter {
  readonly name = 'memory' as const;

  async loadRoom(): Promise<PersistedRoomRecord | null> {
    return null;
  }

  async saveRoom(): Promise<void> {
    // No-op
  }

  async deleteRoom(): Promise<void> {
    // No-op
  }
}

export class UpstashRedisAdapter implements RoomPersistenceAdapter {
  readonly name = 'upstash-redis' as const;
  private readonly url: string;
  private readonly token: string;

  constructor(url: string, token: string) {
    this.url = url.replace(/\/+$/, '');
    this.token = token;
  }

  private async runCommand<T = unknown>(command: unknown[]): Promise<T | null> {
    try {
      const res = await fetch(this.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(command)
      });
      if (!res.ok) {
        console.error(`[UpstashRedis] HTTP ${res.status} for ${String(command[0])}`);
        return null;
      }
      const data = (await res.json()) as { result?: T; error?: string };
      if (data.error) {
        console.error('[UpstashRedis] Command error:', data.error);
        return null;
      }
      return data.result ?? null;
    } catch (err) {
      console.error('[UpstashRedis] Request failed:', err);
      return null;
    }
  }

  async loadRoom(code: string): Promise<PersistedRoomRecord | null> {
    const raw = await this.runCommand<string | null>(['GET', `${KEY_PREFIX}${code}`]);
    if (!raw || typeof raw !== 'string') {
      return null;
    }
    try {
      return JSON.parse(raw) as PersistedRoomRecord;
    } catch {
      return null;
    }
  }

  async saveRoom(record: PersistedRoomRecord): Promise<void> {
    await this.runCommand([
      'SET',
      `${KEY_PREFIX}${record.code}`,
      JSON.stringify(record),
      'EX',
      String(ROOM_TTL_SECONDS)
    ]);
  }

  async deleteRoom(code: string): Promise<void> {
    await this.runCommand(['DEL', `${KEY_PREFIX}${code}`]);
  }
}

export class FileSnapshotAdapter implements RoomPersistenceAdapter {
  readonly name = 'file' as const;
  private readonly filePath: string;
  private writeChain: Promise<void> = Promise.resolve();
  private cache: Record<string, PersistedRoomRecord> | null = null;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  private async ensureCacheLoaded(): Promise<Record<string, PersistedRoomRecord>> {
    if (this.cache !== null) {
      return this.cache;
    }
    try {
      const raw = await fs.promises.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, PersistedRoomRecord>;
      this.cache = parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      this.cache = {};
    }
    return this.cache;
  }

  private enqueueWrite(task: () => Promise<void>): Promise<void> {
    const next = this.writeChain.then(task, task);
    this.writeChain = next.catch(() => {});
    return next;
  }

  private async flushCacheToDisk(cache: Record<string, PersistedRoomRecord>): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fs.promises.mkdir(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.promises.writeFile(tmpPath, JSON.stringify(cache), 'utf8');
    await fs.promises.rename(tmpPath, this.filePath);
  }

  async loadAllRooms(): Promise<PersistedRoomRecord[]> {
    const cache = await this.ensureCacheLoaded();
    return Object.values(cache);
  }

  async loadRoom(code: string): Promise<PersistedRoomRecord | null> {
    const cache = await this.ensureCacheLoaded();
    return cache[code] ? structuredClone(cache[code]) : null;
  }

  async saveRoom(record: PersistedRoomRecord): Promise<void> {
    await this.enqueueWrite(async () => {
      const cache = await this.ensureCacheLoaded();
      cache[record.code] = structuredClone(record);
      await this.flushCacheToDisk(cache);
    });
  }

  async deleteRoom(code: string): Promise<void> {
    await this.enqueueWrite(async () => {
      const cache = await this.ensureCacheLoaded();
      if (!(code in cache)) {
        return;
      }
      delete cache[code];
      await this.flushCacheToDisk(cache);
    });
  }
}

export function createDefaultPersistenceAdapter(options?: {
  disablePersistence?: boolean;
  filePath?: string;
}): RoomPersistenceAdapter {
  if (options?.disablePersistence) {
    return new MemoryOnlyAdapter();
  }

  if (options?.filePath) {
    return new FileSnapshotAdapter(options.filePath);
  }

  const redisUrl =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const redisToken =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

  if (redisUrl && redisToken) {
    return new UpstashRedisAdapter(redisUrl, redisToken);
  }

  if (
    !process.env.VERCEL &&
    process.env.NODE_ENV !== 'test' &&
    process.env.PERSIST_FILE !== 'false'
  ) {
    const targetPath =
      options?.filePath ?? path.resolve(process.cwd(), 'data/rooms.json');
    return new FileSnapshotAdapter(targetPath);
  }

  return new MemoryOnlyAdapter();
}
