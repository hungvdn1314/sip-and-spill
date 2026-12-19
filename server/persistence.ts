import fs from 'node:fs';
import path from 'node:path';
import type {
  CheersEvent,
  FeedItem,
  GameId,
  GameState,
  PartyStats,
  PickerEvent,
  Player,
  ReactionEvent,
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
    mrWhitePlayerId?: string | null;
    participantIds: string[];
    votes: Record<string, string>;
    usedPairIds: string[];
  } | null;
  paranoiaSecret?: {
    promptText: string;
    usedIds: string[];
  } | null;
  insideJokePool?: {
    most_likely: Array<{ id: string; text: string }>;
    truth_or_dare: Array<{ id: string; type: 'truth' | 'dare'; text: string }>;
    never_have_i_ever: Array<{ id: string; text: string }>;
  };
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
  reactionCooldownByPlayerId?: Record<string, number>;
  lastSeenByPlayerId: Record<string, number>;
  lastCheers: CheersEvent | null;
  lastReaction?: ReactionEvent | null;
  lastPicker?: PickerEvent | null;
  partyStats?: PartyStats;
  emptySince: number | null;
  privateState: PersistedPrivateState;
}

export class PersistenceUnavailableError extends Error {
  constructor(message = 'Hệ thống lưu trữ tạm thời không phản hồi.') {
    super(message);
    this.name = 'PersistenceUnavailableError';
  }
}

export interface SaveRoomOptions {
  expectedStateVersion?: number;
  onlyIfAbsent?: boolean;
}

export interface SaveRoomResult {
  saved: boolean;
  conflict?: boolean;
  currentVersion?: number;
}

export type PresenceMap = Record<string, number>;

export interface RoomPersistenceAdapter {
  readonly name: 'upstash-redis' | 'file' | 'memory';
  loadRoom(code: string): Promise<PersistedRoomRecord | null>;
  saveRoom(record: PersistedRoomRecord, options?: SaveRoomOptions): Promise<SaveRoomResult>;
  deleteRoom(code: string): Promise<void>;
  touchPresence?(code: string, playerId: string, seenAt: number): Promise<void>;
  loadPresence?(code: string): Promise<PresenceMap>;
  loadAllRooms?(): Promise<PersistedRoomRecord[]>;
}

export class MemoryOnlyAdapter implements RoomPersistenceAdapter {
  readonly name = 'memory' as const;

  async loadRoom(): Promise<PersistedRoomRecord | null> {
    return null;
  }

  async saveRoom(): Promise<SaveRoomResult> {
    return { saved: true };
  }

  async deleteRoom(): Promise<void> {
    // No-op
  }
}

const PRESENCE_KEY_PREFIX = 'tiec-tung:presence:';

const CAS_SAVE_LUA = `
local current = redis.call('GET', KEYS[1])
if not current then
  redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
  return {1, tonumber(ARGV[4]) or 0}
end
local ok, decoded = pcall(cjson.decode, current)
local curVer = 0
if ok and type(decoded) == 'table' and type(decoded.stateVersion) == 'number' then
  curVer = decoded.stateVersion
end
if tostring(curVer) ~= tostring(ARGV[1]) then
  return {0, curVer}
end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
return {1, tonumber(ARGV[4]) or 0}
`;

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
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      let res: Response;
      try {
        res = await fetch(this.url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(command),
          signal: controller.signal
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!res.ok) {
        const msg = `[UpstashRedis] HTTP ${res.status} for ${String(command[0])}`;
        console.error(msg);
        throw new PersistenceUnavailableError(msg);
      }
      const data = (await res.json()) as { result?: T; error?: string };
      if (data.error) {
        const msg = `[UpstashRedis] Command error: ${data.error}`;
        console.error(msg);
        throw new PersistenceUnavailableError(msg);
      }
      return data.result ?? null;
    } catch (err) {
      if (err instanceof PersistenceUnavailableError) {
        throw err;
      }
      console.error('[UpstashRedis] Request failed:', err);
      throw new PersistenceUnavailableError('Không thể kết nối tới Upstash Redis.');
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

  async saveRoom(record: PersistedRoomRecord, options?: SaveRoomOptions): Promise<SaveRoomResult> {
    const key = `${KEY_PREFIX}${record.code}`;
    const payload = JSON.stringify(record);

    if (options?.onlyIfAbsent) {
      const res = await this.runCommand<string | null>([
        'SET',
        key,
        payload,
        'EX',
        String(ROOM_TTL_SECONDS),
        'NX'
      ]);
      return res === 'OK' ? { saved: true } : { saved: false, conflict: true };
    }

    if (options?.expectedStateVersion !== undefined) {
      const res = await this.runCommand<[number, number] | null>([
        'EVAL',
        CAS_SAVE_LUA,
        '1',
        key,
        String(options.expectedStateVersion),
        payload,
        String(ROOM_TTL_SECONDS),
        String(record.stateVersion)
      ]);
      const okFlag = Array.isArray(res) ? Number(res[0]) : 0;
      const curVer = Array.isArray(res) && typeof res[1] === 'number' ? res[1] : undefined;
      if (okFlag === 1) {
        return { saved: true };
      }
      return { saved: false, conflict: true, currentVersion: curVer };
    }

    await this.runCommand([
      'SET',
      key,
      payload,
      'EX',
      String(ROOM_TTL_SECONDS)
    ]);
    return { saved: true };
  }

  async deleteRoom(code: string): Promise<void> {
    await this.runCommand(['DEL', `${KEY_PREFIX}${code}`, `${PRESENCE_KEY_PREFIX}${code}`]);
  }

  async touchPresence(code: string, playerId: string, seenAt: number): Promise<void> {
    const key = `${PRESENCE_KEY_PREFIX}${code}`;
    await this.runCommand(['HSET', key, playerId, String(seenAt)]);
    await this.runCommand(['EXPIRE', key, String(ROOM_TTL_SECONDS)]);
  }

  async loadPresence(code: string): Promise<PresenceMap> {
    const raw = await this.runCommand<string[] | Record<string, string> | null>([
      'HGETALL',
      `${PRESENCE_KEY_PREFIX}${code}`
    ]);
    const result: PresenceMap = {};
    if (!raw) {
      return result;
    }
    if (Array.isArray(raw)) {
      for (let i = 0; i + 1 < raw.length; i += 2) {
        const pid = String(raw[i]);
        const ts = Number(raw[i + 1]);
        if (pid && Number.isFinite(ts)) {
          result[pid] = ts;
        }
      }
      return result;
    }
    if (typeof raw === 'object') {
      for (const [pid, val] of Object.entries(raw)) {
        const ts = Number(val);
        if (pid && Number.isFinite(ts)) {
          result[pid] = ts;
        }
      }
    }
    return result;
  }
}

export class FileSnapshotAdapter implements RoomPersistenceAdapter {
  readonly name = 'file' as const;
  private readonly filePath: string;
  private writeChain: Promise<unknown> = Promise.resolve();
  private cache: Record<string, PersistedRoomRecord> | null = null;
  private presence: Record<string, PresenceMap> = {};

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

  private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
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
    return Object.values(cache).map((item) => structuredClone(item));
  }

  async loadRoom(code: string): Promise<PersistedRoomRecord | null> {
    const cache = await this.ensureCacheLoaded();
    return cache[code] ? structuredClone(cache[code]) : null;
  }

  async saveRoom(record: PersistedRoomRecord, options?: SaveRoomOptions): Promise<SaveRoomResult> {
    return this.enqueueWrite(async () => {
      const cache = await this.ensureCacheLoaded();
      const existing = cache[record.code];
      if (options?.onlyIfAbsent && existing) {
        return { saved: false, conflict: true, currentVersion: existing.stateVersion };
      }
      if (options?.expectedStateVersion !== undefined) {
        const curVer = existing?.stateVersion;
        if (existing && curVer !== options.expectedStateVersion) {
          return { saved: false, conflict: true, currentVersion: curVer };
        }
      }
      cache[record.code] = structuredClone(record);
      await this.flushCacheToDisk(cache);
      return { saved: true };
    });
  }

  async deleteRoom(code: string): Promise<void> {
    await this.enqueueWrite(async () => {
      const cache = await this.ensureCacheLoaded();
      delete this.presence[code];
      if (!(code in cache)) {
        return;
      }
      delete cache[code];
      await this.flushCacheToDisk(cache);
    });
  }

  async touchPresence(code: string, playerId: string, seenAt: number): Promise<void> {
    const map = this.presence[code] ?? {};
    map[playerId] = Math.max(map[playerId] ?? 0, seenAt);
    this.presence[code] = map;
  }

  async loadPresence(code: string): Promise<PresenceMap> {
    return { ...(this.presence[code] ?? {}) };
  }
}

export class InMemoryCasAdapter implements RoomPersistenceAdapter {
  readonly name = 'upstash-redis' as const;
  private readonly rooms = new Map<string, PersistedRoomRecord>();
  private readonly presence = new Map<string, PresenceMap>();
  simulateFailure: { load?: boolean; save?: boolean } = {};

  async loadAllRooms(): Promise<PersistedRoomRecord[]> {
    if (this.simulateFailure.load) {
      throw new PersistenceUnavailableError('Simulated storage read outage');
    }
    return [...this.rooms.values()].map((item) => structuredClone(item));
  }

  async loadRoom(code: string): Promise<PersistedRoomRecord | null> {
    if (this.simulateFailure.load) {
      throw new PersistenceUnavailableError('Simulated storage read outage');
    }
    const existing = this.rooms.get(code);
    return existing ? structuredClone(existing) : null;
  }

  async saveRoom(record: PersistedRoomRecord, options?: SaveRoomOptions): Promise<SaveRoomResult> {
    if (this.simulateFailure.save) {
      throw new PersistenceUnavailableError('Simulated storage write outage');
    }
    const existing = this.rooms.get(record.code);
    if (options?.onlyIfAbsent && existing) {
      return { saved: false, conflict: true, currentVersion: existing.stateVersion };
    }
    if (options?.expectedStateVersion !== undefined) {
      if (existing && existing.stateVersion !== options.expectedStateVersion) {
        return { saved: false, conflict: true, currentVersion: existing.stateVersion };
      }
    }
    this.rooms.set(record.code, structuredClone(record));
    return { saved: true };
  }

  async deleteRoom(code: string): Promise<void> {
    this.rooms.delete(code);
    this.presence.delete(code);
  }

  async touchPresence(code: string, playerId: string, seenAt: number): Promise<void> {
    const map = this.presence.get(code) ?? {};
    map[playerId] = Math.max(map[playerId] ?? 0, seenAt);
    this.presence.set(code, map);
  }

  async loadPresence(code: string): Promise<PresenceMap> {
    return { ...(this.presence.get(code) ?? {}) };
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
