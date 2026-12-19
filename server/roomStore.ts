import crypto from 'node:crypto';
import {
  CHEERS_COOLDOWN_MS,
  GAME_CATALOG,
  MAX_CUSTOM_PROMPT_LENGTH,
  MAX_FEED_ITEMS,
  MAX_INSIDE_JOKES_PER_ROOM,
  MAX_NICKNAME_LENGTH,
  MAX_PLAYERS_PER_ROOM,
  MAX_SHOUT_LENGTH,
  REACTION_COOLDOWN_MS,
  REACTION_OPTIONS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH
} from '../shared/constants';
import {
  formatMostLikelyPrompt,
  formatNeverHaveIEverPrompt,
  formatTruthOrDarePrompt
} from '../shared/formatting';
import type { ErrorCode } from '../shared/protocol';
import type {
  AvatarId,
  CheersEvent,
  FeedItem,
  GameAction,
  GameId,
  MoodId,
  PartyStats,
  PickerEvent,
  Player,
  ReactionEvent,
  ReactionKind,
  RoomPhase,
  RoomSnapshot,
  StartGameOptions
} from '../shared/types';
import {
  isValidAvatarId,
  isValidGameId,
  isValidInsideJokeTarget,
  isValidMoodId,
  isValidReactionKind,
  isValidRoomCode,
  normalizeRoomCode,
  validateBoundedText,
  validateNickname
} from '../shared/validation';
import {
  advanceTurnByHost,
  cleanupRemovedPlayerFromGame,
  createEmptyPrivateState,
  createInitialGameState,
  dispatchGameAction,
  getNextTurnPlayerId,
  type GameEngineContext,
  type PrivateGameState,
  type RoomStateData
} from './games';
import { syncReflexStageByClock } from './games/kingsCup';
import { projectParanoiaStateForViewer } from './games/paranoia';
import { projectUndercoverStateForViewer } from './games/undercoverSpy';
import {
  createDefaultPersistenceAdapter,
  PersistenceUnavailableError,
  type PersistedRoomRecord,
  type RoomPersistenceAdapter,
  type SaveRoomOptions
} from './persistence';

const HOST_FAILOVER_DELAY_MS = 90_000;
const SERVERLESS_STALE_PLAYER_MS = 35_000;
const DEFAULT_EMPTY_ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const DEFAULT_REFLEX_BEAT_MS = 700;

export interface RoomStoreOptions {
  reflexBeatMs?: number;
  persistence?: RoomPersistenceAdapter;
  disablePersistence?: boolean;
  persistenceFilePath?: string;
  isServerless?: boolean;
}

function createEmptyPartyStats(): PartyStats {
  return {
    cheersByPlayerId: {},
    mostLikelyTargetByPlayerId: {},
    reflexFastestByPlayerId: {},
    reflexSlowestByPlayerId: {},
    spyWinsByPlayerId: {},
    roundsPlayed: 0
  };
}

interface ServerRoomRecord extends RoomStateData {
  tokensByPlayerId: Map<string, string>;
  cheersCooldownByPlayerId: Map<string, number>;
  reactionCooldownByPlayerId: Map<string, number>;
  lastSeenByPlayerId: Map<string, number>;
  lastCheers: CheersEvent | null;
  lastReaction: ReactionEvent | null;
  lastPicker: PickerEvent | null;
  partyStats: PartyStats;
  privateState: PrivateGameState;
  hostDisconnectTimer: NodeJS.Timeout | null;
  reflexTimer: NodeJS.Timeout | null;
  emptySince: number | null;
}

export type StoreErrorResult = {
  ok: false;
  code: ErrorCode;
  message: string;
};

export type CreateRoomResult =
  | {
      ok: true;
      roomCode: string;
      playerId: string;
      sessionToken: string;
      room: RoomSnapshot;
    }
  | { ok: false; error: string };

export type JoinRoomResult =
  | {
      ok: true;
      playerId: string;
      sessionToken: string;
      room: RoomSnapshot;
    }
  | StoreErrorResult;

export type RoomUpdateResult =
  | { ok: true; room: RoomSnapshot; changed?: boolean }
  | StoreErrorResult;

export type CheersResult =
  | { ok: true; cheers: CheersEvent; room: RoomSnapshot }
  | StoreErrorResult;

export type ReactionResult =
  | { ok: true; reaction: ReactionEvent; room: RoomSnapshot }
  | StoreErrorResult;

export type PickerResult =
  | { ok: true; picker: PickerEvent; room: RoomSnapshot }
  | StoreErrorResult;

export type KickResult =
  | { ok: true; kickedPlayer: Player; room: RoomSnapshot }
  | StoreErrorResult;

export type RoomInfoResult =
  | {
      exists: true;
      code: string;
      playerCount: number;
      phase: RoomPhase;
      activeGameId: GameId | null;
    }
  | { exists: false };

export class RoomStore {
  private readonly rooms = new Map<string, ServerRoomRecord>();
  private readonly roomLocks = new Map<string, Promise<void>>();
  private readonly lastPresencePersistAt = new Map<string, number>();
  private readonly reflexBeatMs: number;
  private readonly persistence: RoomPersistenceAdapter;
  private readonly serverlessMode: boolean;
  private onAsyncBroadcast: ((roomCode: string) => void) | null = null;
  private idCounter = 0;
  private suppressAutoPersistDepth = 0;

  constructor(options?: RoomStoreOptions) {
    this.reflexBeatMs =
      typeof options?.reflexBeatMs === 'number' && options.reflexBeatMs > 0
        ? options.reflexBeatMs
        : DEFAULT_REFLEX_BEAT_MS;
    this.persistence =
      options?.persistence ??
      createDefaultPersistenceAdapter({
        disablePersistence: options?.disablePersistence,
        filePath: options?.persistenceFilePath
      });
    this.serverlessMode = Boolean(options?.isServerless ?? process.env.VERCEL);
  }

  getStorageName(): string {
    return this.persistence.name;
  }

  isServerlessMode(): boolean {
    return this.serverlessMode;
  }

  setAsyncBroadcastHandler(handler: (roomCode: string) => void): void {
    this.onAsyncBroadcast = handler;
  }

  private schedulePersistIfStateful(rawCode: string): void {
    if (
      this.suppressAutoPersistDepth === 0 &&
      !this.serverlessMode &&
      this.persistence.name !== 'memory'
    ) {
      void this.persistRoom(rawCode);
    }
  }

  private serializeRecord(record: ServerRoomRecord): PersistedRoomRecord {
    return {
      code: record.code,
      createdAt: record.createdAt,
      phase: record.phase,
      players: structuredClone(record.players),
      activeGameId: record.activeGameId,
      gameState: structuredClone(record.gameState),
      feed: structuredClone(record.feed),
      stateVersion: record.stateVersion,
      tokensByPlayerId: Object.fromEntries(record.tokensByPlayerId.entries()),
      cheersCooldownByPlayerId: Object.fromEntries(
        record.cheersCooldownByPlayerId.entries()
      ),
      reactionCooldownByPlayerId: Object.fromEntries(
        record.reactionCooldownByPlayerId.entries()
      ),
      lastSeenByPlayerId: Object.fromEntries(record.lastSeenByPlayerId.entries()),
      lastCheers: record.lastCheers ? structuredClone(record.lastCheers) : null,
      lastReaction: record.lastReaction ? structuredClone(record.lastReaction) : null,
      lastPicker: record.lastPicker ? structuredClone(record.lastPicker) : null,
      partyStats: structuredClone(record.partyStats),
      emptySince: record.emptySince,
      privateState: {
        kingsCupDeck: structuredClone(record.privateState.kingsCupDeck),
        todUsedIds: Array.from(record.privateState.todUsedIds),
        mlDeckQueue: structuredClone(record.privateState.mlDeckQueue),
        mlVotes: { ...record.privateState.mlVotes },
        nhieDeckQueue: structuredClone(record.privateState.nhieDeckQueue),
        deepTalkUsedIds: Array.from(record.privateState.deepTalkUsedIds),
        spySecret: record.privateState.spySecret
          ? {
              civilianWord: record.privateState.spySecret.civilianWord,
              spyWord: record.privateState.spySecret.spyWord,
              spyPlayerIds: Array.from(record.privateState.spySecret.spyPlayerIds),
              mrWhitePlayerId: record.privateState.spySecret.mrWhitePlayerId ?? null,
              participantIds: Array.from(
                record.privateState.spySecret.participantIds
              ),
              votes: { ...record.privateState.spySecret.votes },
              usedPairIds: Array.from(record.privateState.spySecret.usedPairIds)
            }
          : null,
        paranoiaSecret: record.privateState.paranoiaSecret
          ? {
              promptText: record.privateState.paranoiaSecret.promptText,
              usedIds: Array.from(record.privateState.paranoiaSecret.usedIds)
            }
          : null,
        insideJokePool: structuredClone(record.privateState.insideJokePool),
        reflexStartMs: record.privateState.reflexStartMs ?? null,
        reflexBeatMs: this.reflexBeatMs
      }
    };
  }

  private hydrateRecord(
    persisted: PersistedRoomRecord,
    resetConnectedOnBoot = false
  ): ServerRoomRecord {
    const players = structuredClone(persisted.players);
    if (resetConnectedOnBoot) {
      for (const p of players) {
        p.connected = false;
      }
    }

    const emptyPool = createEmptyPrivateState().insideJokePool;
    const rawPool = persisted.privateState?.insideJokePool;

    const privateState: PrivateGameState = {
      kingsCupDeck: structuredClone(persisted.privateState?.kingsCupDeck ?? []),
      todUsedIds: new Set(persisted.privateState?.todUsedIds ?? []),
      mlDeckQueue: structuredClone(persisted.privateState?.mlDeckQueue ?? []),
      mlVotes: { ...(persisted.privateState?.mlVotes ?? {}) },
      nhieDeckQueue: structuredClone(persisted.privateState?.nhieDeckQueue ?? []),
      deepTalkUsedIds: new Set(persisted.privateState?.deepTalkUsedIds ?? []),
      spySecret: persisted.privateState?.spySecret
        ? {
            civilianWord: persisted.privateState.spySecret.civilianWord,
            spyWord: persisted.privateState.spySecret.spyWord,
            spyPlayerIds: new Set(persisted.privateState.spySecret.spyPlayerIds),
            mrWhitePlayerId: persisted.privateState.spySecret.mrWhitePlayerId ?? null,
            participantIds: new Set(persisted.privateState.spySecret.participantIds),
            votes: { ...persisted.privateState.spySecret.votes },
            usedPairIds: new Set(persisted.privateState.spySecret.usedPairIds)
          }
        : null,
      paranoiaSecret: persisted.privateState?.paranoiaSecret
        ? {
            promptText: persisted.privateState.paranoiaSecret.promptText,
            usedIds: new Set(persisted.privateState.paranoiaSecret.usedIds ?? [])
          }
        : null,
      insideJokePool: {
        most_likely: structuredClone(rawPool?.most_likely ?? emptyPool.most_likely),
        truth_or_dare: structuredClone(
          rawPool?.truth_or_dare ?? emptyPool.truth_or_dare
        ),
        never_have_i_ever: structuredClone(
          rawPool?.never_have_i_ever ?? emptyPool.never_have_i_ever
        )
      },
      reflexStartMs: persisted.privateState?.reflexStartMs ?? null,
      reflexBeatMs: persisted.privateState?.reflexBeatMs ?? this.reflexBeatMs
    };

    const existing = this.rooms.get(persisted.code);
    if (existing) {
      this.clearHostTimer(existing);
      this.clearReflexTimer(existing);
    }

    const emptyStats = createEmptyPartyStats();
    const rawStats = persisted.partyStats;

    return {
      code: persisted.code,
      createdAt: persisted.createdAt,
      phase: persisted.phase,
      players,
      activeGameId: persisted.activeGameId,
      gameState: structuredClone(persisted.gameState),
      feed: structuredClone(persisted.feed),
      stateVersion: persisted.stateVersion,
      tokensByPlayerId: new Map(Object.entries(persisted.tokensByPlayerId ?? {})),
      cheersCooldownByPlayerId: new Map(
        Object.entries(persisted.cheersCooldownByPlayerId ?? {})
      ),
      reactionCooldownByPlayerId: new Map(
        Object.entries(persisted.reactionCooldownByPlayerId ?? {})
      ),
      lastSeenByPlayerId: new Map(Object.entries(persisted.lastSeenByPlayerId ?? {})),
      lastCheers: persisted.lastCheers ? structuredClone(persisted.lastCheers) : null,
      lastReaction: persisted.lastReaction
        ? structuredClone(persisted.lastReaction)
        : null,
      lastPicker: persisted.lastPicker ? structuredClone(persisted.lastPicker) : null,
      partyStats: {
        cheersByPlayerId: { ...(rawStats?.cheersByPlayerId ?? emptyStats.cheersByPlayerId) },
        mostLikelyTargetByPlayerId: {
          ...(rawStats?.mostLikelyTargetByPlayerId ?? emptyStats.mostLikelyTargetByPlayerId)
        },
        reflexFastestByPlayerId: {
          ...(rawStats?.reflexFastestByPlayerId ?? emptyStats.reflexFastestByPlayerId)
        },
        reflexSlowestByPlayerId: {
          ...(rawStats?.reflexSlowestByPlayerId ?? emptyStats.reflexSlowestByPlayerId)
        },
        spyWinsByPlayerId: { ...(rawStats?.spyWinsByPlayerId ?? emptyStats.spyWinsByPlayerId) },
        roundsPlayed:
          typeof rawStats?.roundsPlayed === 'number'
            ? rawStats.roundsPlayed
            : emptyStats.roundsPlayed
      },
      privateState,
      hostDisconnectTimer: null,
      reflexTimer: null,
      emptySince: persisted.emptySince ?? null
    };
  }

  async hydrateFromDisk(): Promise<void> {
    if (!this.persistence.loadAllRooms) {
      return;
    }
    const records = await this.persistence.loadAllRooms();
    const now = Date.now();
    for (const item of records) {
      if (
        item.emptySince !== null &&
        now - item.emptySince > DEFAULT_EMPTY_ROOM_TTL_MS
      ) {
        await this.persistence.deleteRoom(item.code);
        continue;
      }
      const hydrated = this.hydrateRecord(item, !this.serverlessMode);
      this.rooms.set(hydrated.code, hydrated);
    }
  }

  private async withRoomLock<T>(rawCode: string, task: () => Promise<T>): Promise<T> {
    const code = normalizeRoomCode(rawCode);
    const prev = this.roomLocks.get(code) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chained = prev.then(() => gate, () => gate);
    this.roomLocks.set(code, chained);
    await prev.catch(() => {});
    try {
      return await task();
    } finally {
      release();
      if (this.roomLocks.get(code) === chained) {
        this.roomLocks.delete(code);
      }
    }
  }

  async ensureRoomLoaded(
    rawCode: string,
    options?: { forceRefresh?: boolean }
  ): Promise<boolean> {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      return false;
    }
    if (!options?.forceRefresh && this.rooms.has(code)) {
      return true;
    }
    if (this.persistence.name === 'memory') {
      return this.rooms.has(code);
    }

    const loaded = await this.persistence.loadRoom(code);
    if (!loaded) {
      if (options?.forceRefresh && this.rooms.has(code)) {
        const existing = this.rooms.get(code)!;
        this.clearHostTimer(existing);
        this.clearReflexTimer(existing);
        this.rooms.delete(code);
      }
      return this.rooms.has(code);
    }

    const hydrated = this.hydrateRecord(loaded, false);
    if (this.persistence.loadPresence) {
      try {
        const presence = await this.persistence.loadPresence(code);
        for (const [pid, seenAt] of Object.entries(presence)) {
          const prev = hydrated.lastSeenByPlayerId.get(pid) ?? 0;
          if (seenAt > prev) {
            hydrated.lastSeenByPlayerId.set(pid, seenAt);
          }
        }
      } catch {
        // Presence read is best-effort when main room snapshot loaded cleanly
      }
    }
    this.rooms.set(code, hydrated);
    return true;
  }

  async persistRoom(rawCode: string, options?: SaveRoomOptions): Promise<boolean> {
    if (this.persistence.name === 'memory') {
      return true;
    }
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      await this.persistence.deleteRoom(code);
      return true;
    }
    const res = await this.persistence.saveRoom(this.serializeRecord(record), options);
    return res.saved;
  }

  async recordPresenceHeartbeat(rawCode: string, playerId: string): Promise<void> {
    if (this.persistence.name === 'memory' || !this.persistence.touchPresence) {
      return;
    }
    const code = normalizeRoomCode(rawCode);
    const key = `${code}:${playerId}`;
    const now = Date.now();
    const lastSent = this.lastPresencePersistAt.get(key) ?? 0;
    if (now - lastSent < 8_000) {
      return;
    }
    this.lastPresencePersistAt.set(key, now);
    try {
      await this.persistence.touchPresence(code, playerId, now);
    } catch {
      // Heartbeat hash write failure is non-fatal
    }
  }

  async createRoomPersistent(
    nicknameRaw: unknown,
    avatarIdRaw: unknown
  ): Promise<CreateRoomResult> {
    const maxAttempts = 5;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      let result: CreateRoomResult;
      this.suppressAutoPersistDepth += 1;
      try {
        result = this.createRoom(nicknameRaw, avatarIdRaw);
      } finally {
        this.suppressAutoPersistDepth -= 1;
      }
      if (!result.ok || this.persistence.name === 'memory') {
        return result;
      }
      try {
        const saved = await this.persistRoom(result.roomCode, { onlyIfAbsent: true });
        if (saved) {
          return result;
        }
        this.rooms.delete(result.roomCode);
      } catch (err) {
        this.rooms.delete(result.roomCode);
        throw err;
      }
    }
    throw new PersistenceUnavailableError('Không thể khởi tạo mã bàn duy nhất, vui lòng thử lại.');
  }

  async runAtomicMutation<T>(
    rawCode: string,
    mutate: () => { shouldPersist: boolean; result: T },
    maxRetries = 8
  ): Promise<T> {
    const code = normalizeRoomCode(rawCode);
    return this.withRoomLock(code, async () => {
      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        await this.ensureRoomLoaded(code, {
          forceRefresh: this.serverlessMode || attempt > 0
        });
        const beforeVersion = this.rooms.get(code)?.stateVersion;
        let outcome: { shouldPersist: boolean; result: T };
        this.suppressAutoPersistDepth += 1;
        try {
          outcome = mutate();
        } finally {
          this.suppressAutoPersistDepth -= 1;
        }
        if (!outcome.shouldPersist || this.persistence.name === 'memory') {
          return outcome.result;
        }
        if (!this.rooms.has(code)) {
          await this.persistRoom(code);
          return outcome.result;
        }
        const saved = await this.persistRoom(
          code,
          this.serverlessMode && beforeVersion !== undefined
            ? { expectedStateVersion: beforeVersion }
            : undefined
        );
        if (saved) {
          return outcome.result;
        }
        if (attempt < maxRetries) {
          await new Promise((resolve) =>
            setTimeout(resolve, 10 + Math.floor(Math.random() * 25))
          );
        }
      }
      throw new PersistenceUnavailableError(
        'Bàn tiệc đang có nhiều thao tác cùng lúc, vui lòng thử lại.'
      );
    });
  }

  async pollRoomStateServerless(
    rawCode: string,
    playerId: string | null,
    sessionToken: string | null
  ): Promise<
    | { status: 'not_found' }
    | { status: 'unauthorized' }
    | {
        status: 'ok';
        room: RoomSnapshot;
        latestCheers: CheersEvent | null;
        latestReaction: ReactionEvent | null;
        latestPicker: PickerEvent | null;
      }
  > {
    const code = normalizeRoomCode(rawCode);
    await this.ensureRoomLoaded(code, { forceRefresh: this.serverlessMode });
    if (!this.getRoomInfo(code).exists) {
      return { status: 'not_found' };
    }
    if (!playerId || !sessionToken || !this.validatePlayerSession(code, playerId, sessionToken)) {
      return { status: 'unauthorized' };
    }

    await this.recordPresenceHeartbeat(code, playerId);

    const initialPresence = this.touchPlayerPresence(code, playerId);
    if (!initialPresence.room) {
      return { status: 'not_found' };
    }

    if (!initialPresence.changed || this.persistence.name === 'memory') {
      return {
        status: 'ok',
        room: initialPresence.room,
        latestCheers: initialPresence.latestCheers,
        latestReaction: initialPresence.latestReaction,
        latestPicker: initialPresence.latestPicker
      };
    }

    const synced = await this.runAtomicMutation<
      | null
      | 'unauthorized'
      | {
          changed: boolean;
          room: RoomSnapshot | null;
          latestCheers: CheersEvent | null;
          latestReaction: ReactionEvent | null;
          latestPicker: PickerEvent | null;
        }
    >(code, () => {
      if (!this.getRoomInfo(code).exists) {
        return { shouldPersist: false, result: null };
      }
      if (!this.validatePlayerSession(code, playerId, sessionToken)) {
        return { shouldPersist: false, result: 'unauthorized' };
      }
      const p = this.touchPlayerPresence(code, playerId);
      return { shouldPersist: p.changed, result: p };
    });

    if (synced === null) {
      return { status: 'not_found' };
    }
    if (synced === 'unauthorized') {
      return { status: 'unauthorized' };
    }
    if (!synced.room) {
      return { status: 'not_found' };
    }
    return {
      status: 'ok',
      room: synced.room,
      latestCheers: synced.latestCheers,
      latestReaction: synced.latestReaction,
      latestPicker: synced.latestPicker
    };
  }

  validatePlayerSession(
    rawCode: string,
    playerId: string,
    sessionToken: string
  ): boolean {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) return false;
    const expected = record.tokensByPlayerId.get(playerId);
    if (!expected || expected !== sessionToken) {
      return false;
    }
    return record.players.some((p) => p.id === playerId);
  }

  touchPlayerPresence(
    rawCode: string,
    playerId: string
  ): {
    changed: boolean;
    room: RoomSnapshot | null;
    latestCheers: CheersEvent | null;
    latestReaction: ReactionEvent | null;
    latestPicker: PickerEvent | null;
  } {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        changed: false,
        room: null,
        latestCheers: null,
        latestReaction: null,
        latestPicker: null
      };
    }
    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        changed: false,
        room: null,
        latestCheers: null,
        latestReaction: null,
        latestPicker: null
      };
    }

    const now = Date.now();
    let changed = false;
    record.lastSeenByPlayerId.set(playerId, now);

    if (!player.connected) {
      player.connected = true;
      this.updateEmptyTimestamp(record);
      changed = true;
    }

    if (record.phase === 'playing' && record.gameState?.gameId === 'kings_cup') {
      if (syncReflexStageByClock(record.gameState, record.privateState, now)) {
        changed = true;
      }
    }

    if (this.serverlessMode) {
      for (const other of record.players) {
        if (other.id !== playerId && other.connected) {
          const lastSeen = record.lastSeenByPlayerId.get(other.id) ?? other.joinedAt;
          if (now - lastSeen > SERVERLESS_STALE_PLAYER_MS) {
            other.connected = false;
            changed = true;
          }
        }
      }

      const currentHost = record.players.find((p) => p.isHost);
      if (currentHost && !currentHost.connected) {
        const hostLastSeen =
          record.lastSeenByPlayerId.get(currentHost.id) ?? currentHost.joinedAt;
        if (now - hostLastSeen > HOST_FAILOVER_DELAY_MS) {
          if (this.promoteNextHost(record, currentHost.id)) {
            changed = true;
          }
        }
      }
    }

    if (changed) {
      record.stateVersion += 1;
    }

    return {
      changed,
      room: this.toSnapshot(record, playerId),
      latestCheers: record.lastCheers,
      latestReaction: record.lastReaction,
      latestPicker: record.lastPicker
    };
  }

  private createId = (prefix: string): string => {
    this.idCounter += 1;
    return `${prefix}-${Date.now().toString(36)}-${this.idCounter.toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  };

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
        const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
        code += ROOM_CODE_ALPHABET[idx];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    throw new Error('Không thể tạo mã phòng mới.');
  }

  private disambiguateNickname(players: Player[], desired: string): string {
    const taken = new Set(players.map((p) => p.nickname.toLowerCase()));
    if (!taken.has(desired.toLowerCase())) {
      return desired;
    }

    let suffixNum = 2;
    while (suffixNum < 1000) {
      const suffix = ` ${suffixNum}`;
      const maxBaseLen = Math.max(1, MAX_NICKNAME_LENGTH - suffix.length);
      const base = desired.slice(0, maxBaseLen).trimEnd();
      const candidate = `${base}${suffix}`.slice(0, MAX_NICKNAME_LENGTH);
      if (!taken.has(candidate.toLowerCase())) {
        return candidate;
      }
      suffixNum += 1;
    }

    return desired.slice(0, MAX_NICKNAME_LENGTH);
  }

  private pushFeed(
    record: ServerRoomRecord,
    type: FeedItem['type'],
    message: string,
    player?: Player
  ): void {
    const item: FeedItem = {
      id: this.createId('feed'),
      type,
      message,
      createdAt: Date.now(),
      ...(player
        ? { playerId: player.id, playerNickname: player.nickname }
        : {})
    };
    record.feed.push(item);
    if (record.feed.length > MAX_FEED_ITEMS) {
      record.feed.splice(0, record.feed.length - MAX_FEED_ITEMS);
    }
  }

  private buildGameContext(record: ServerRoomRecord): GameEngineContext {
    return {
      addFeed: (type, message, player) => {
        this.pushFeed(record, type, message, player);
      },
      awardGameSips: (playerId, amount, reason) => {
        const target = record.players.find((p) => p.id === playerId);
        if (!target || amount <= 0) {
          return;
        }
        target.sips += amount;
        this.pushFeed(
          record,
          'sip',
          `${target.nickname} +${amount} ngụm (${reason}).`,
          target
        );

        // Buddy mirror rule in King's Cup: max 1 mirror (+1 sip) per game event
        if (
          record.gameState &&
          record.gameState.gameId === 'kings_cup' &&
          record.gameState.buddyPair
        ) {
          const [firstId, secondId] = record.gameState.buddyPair;
          let buddyId: string | null = null;
          if (firstId === target.id) {
            buddyId = secondId;
          } else if (secondId === target.id) {
            buddyId = firstId;
          }
          if (buddyId) {
            const buddy = record.players.find((p) => p.id === buddyId);
            if (buddy) {
              buddy.sips += 1;
              this.pushFeed(
                record,
                'sip',
                `${buddy.nickname} uống ké +1 ngụm theo đồng minh ${target.nickname}.`,
                buddy
              );
            }
          }
        }
      },
      getNextTurnPlayerId,
      createId: this.createId,
      scheduleReflexCountdown: () => {
        this.scheduleReflexStep(record);
      },
      clearReflexCountdown: () => {
        this.clearReflexTimer(record);
      },
      recordStat: (kind, pid) => {
        if (kind === 'round_played') {
          record.partyStats.roundsPlayed += 1;
          return;
        }
        if (!pid) return;
        const map =
          kind === 'most_likely_target'
            ? record.partyStats.mostLikelyTargetByPlayerId
            : kind === 'reflex_fastest'
              ? record.partyStats.reflexFastestByPlayerId
              : kind === 'reflex_slowest'
                ? record.partyStats.reflexSlowestByPlayerId
                : record.partyStats.spyWinsByPlayerId;
        map[pid] = (map[pid] ?? 0) + 1;
      }
    };
  }

  private toSnapshot(
    record: ServerRoomRecord,
    viewerPlayerId?: string
  ): RoomSnapshot {
    const projectedGameState =
      record.gameState?.gameId === 'undercover_spy'
        ? projectUndercoverStateForViewer(
            record.gameState,
            record.privateState,
            viewerPlayerId
          )
        : record.gameState?.gameId === 'paranoia'
          ? projectParanoiaStateForViewer(
              record.gameState,
              record.privateState,
              viewerPlayerId
            )
          : record.gameState;

    return structuredClone({
      code: record.code,
      createdAt: record.createdAt,
      phase: record.phase,
      players: record.players,
      activeGameId: record.activeGameId,
      gameState: projectedGameState,
      feed: record.feed,
      stateVersion: record.stateVersion,
      insideJokeCounts: {
        most_likely: record.privateState.insideJokePool.most_likely.length,
        truth_or_dare: record.privateState.insideJokePool.truth_or_dare.length,
        never_have_i_ever: record.privateState.insideJokePool.never_have_i_ever.length
      },
      partyStats: record.partyStats
    });
  }

  private updateEmptyTimestamp(record: ServerRoomRecord): void {
    const hasConnected = record.players.some((p) => p.connected);
    if (hasConnected) {
      record.emptySince = null;
    } else if (record.emptySince === null) {
      record.emptySince = Date.now();
    }
  }

  private clearHostTimer(record: ServerRoomRecord): void {
    if (record.hostDisconnectTimer) {
      clearTimeout(record.hostDisconnectTimer);
      record.hostDisconnectTimer = null;
    }
  }

  private clearReflexTimer(record: ServerRoomRecord): void {
    if (record.reflexTimer) {
      clearTimeout(record.reflexTimer);
      record.reflexTimer = null;
    }
  }

  private scheduleReflexStep(record: ServerRoomRecord): void {
    this.clearReflexTimer(record);
    if (this.serverlessMode) {
      return;
    }
    record.reflexTimer = setTimeout(() => {
      record.reflexTimer = null;
      if (
        !this.rooms.has(record.code) ||
        record.phase !== 'playing' ||
        record.gameState?.gameId !== 'kings_cup'
      ) {
        return;
      }
      const reflex = record.gameState.reflexRound;
      if (!reflex || reflex.stage !== 'arming') {
        return;
      }

      if (reflex.beat === 3) {
        reflex.beat = 2;
        record.stateVersion += 1;
        this.onAsyncBroadcast?.(record.code);
        this.scheduleReflexStep(record);
        return;
      }

      if (reflex.beat === 2) {
        reflex.beat = 1;
        record.stateVersion += 1;
        this.onAsyncBroadcast?.(record.code);
        this.scheduleReflexStep(record);
        return;
      }

      reflex.stage = 'go';
      reflex.beat = null;
      reflex.active = true;
      record.privateState.reflexStartMs = null;
      record.stateVersion += 1;
      this.onAsyncBroadcast?.(record.code);
    }, this.reflexBeatMs);
    record.reflexTimer.unref();
  }

  private promoteNextHost(
    record: ServerRoomRecord,
    excludePlayerId?: string
  ): Player | null {
    const candidates = record.players.filter((p) => p.id !== excludePlayerId);
    if (candidates.length === 0) {
      return null;
    }

    const connectedCandidates = candidates
      .filter((p) => p.connected)
      .sort((a, b) => a.joinedAt - b.joinedAt);
    const nextHost =
      connectedCandidates[0] ??
      candidates.slice().sort((a, b) => a.joinedAt - b.joinedAt)[0];

    if (!nextHost) {
      return null;
    }

    for (const p of record.players) {
      p.isHost = p.id === nextHost.id;
    }
    this.pushFeed(
      record,
      'system',
      `${nextHost.nickname} trở thành chủ phòng mới.`,
      nextHost
    );
    return nextHost;
  }

  getRoomsCount(): number {
    return this.rooms.size;
  }

  getSnapshot(rawCode: string): RoomSnapshot | null {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    return record ? this.toSnapshot(record) : null;
  }

  getSnapshotForPlayer(rawCode: string, viewerPlayerId: string): RoomSnapshot | null {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    return record ? this.toSnapshot(record, viewerPlayerId) : null;
  }

  getRoomInfo(rawCode: string): RoomInfoResult {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      return { exists: false };
    }
    const record = this.rooms.get(code);
    if (!record) {
      return { exists: false };
    }
    return {
      exists: true,
      code: record.code,
      playerCount: record.players.length,
      phase: record.phase,
      activeGameId: record.activeGameId
    };
  }

  createRoom(nicknameRaw: unknown, avatarIdRaw: unknown): CreateRoomResult {
    const nickCheck = validateNickname(nicknameRaw);
    if (!nickCheck.ok) {
      return { ok: false, error: nickCheck.error };
    }
    if (!isValidAvatarId(avatarIdRaw)) {
      return { ok: false, error: 'Biểu tượng đại diện không hợp lệ.' };
    }

    const roomCode = this.generateRoomCode();
    const playerId = this.createId('p');
    const sessionToken = crypto.randomBytes(24).toString('hex');
    const now = Date.now();

    const hostPlayer: Player = {
      id: playerId,
      nickname: nickCheck.value,
      avatarId: avatarIdRaw as AvatarId,
      isHost: true,
      connected: false,
      joinedAt: now,
      sips: 0,
      mood: null
    };

    const record: ServerRoomRecord = {
      code: roomCode,
      createdAt: now,
      phase: 'lobby',
      players: [hostPlayer],
      activeGameId: null,
      gameState: null,
      feed: [],
      stateVersion: 1,
      tokensByPlayerId: new Map([[playerId, sessionToken]]),
      cheersCooldownByPlayerId: new Map(),
      reactionCooldownByPlayerId: new Map(),
      lastSeenByPlayerId: new Map([[playerId, now]]),
      lastCheers: null,
      lastReaction: null,
      lastPicker: null,
      partyStats: createEmptyPartyStats(),
      privateState: {
        ...createEmptyPrivateState(),
        reflexBeatMs: this.reflexBeatMs
      },
      hostDisconnectTimer: null,
      reflexTimer: null,
      emptySince: now
    };

    this.pushFeed(
      record,
      'system',
      `${hostPlayer.nickname} đã mở bàn Sip & Spill (${roomCode}).`,
      hostPlayer
    );
    this.rooms.set(roomCode, record);
    this.schedulePersistIfStateful(roomCode);

    return {
      ok: true,
      roomCode,
      playerId,
      sessionToken,
      room: this.toSnapshot(record, playerId)
    };
  }

  joinRoom(
    rawCode: string,
    nicknameRaw: unknown,
    avatarIdRaw: unknown
  ): JoinRoomResult {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Mã phòng không tồn tại hoặc không hợp lệ.'
      };
    }

    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi với mã này.'
      };
    }

    if (record.players.length >= MAX_PLAYERS_PER_ROOM) {
      return {
        ok: false,
        code: 'ROOM_FULL',
        message: 'Bàn đã đủ 20 người tham gia.'
      };
    }

    const nickCheck = validateNickname(nicknameRaw);
    if (!nickCheck.ok) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: nickCheck.error
      };
    }

    if (!isValidAvatarId(avatarIdRaw)) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: 'Biểu tượng đại diện không hợp lệ.'
      };
    }

    const finalNickname = this.disambiguateNickname(
      record.players,
      nickCheck.value
    );
    const playerId = this.createId('p');
    const sessionToken = crypto.randomBytes(24).toString('hex');

    const newPlayer: Player = {
      id: playerId,
      nickname: finalNickname,
      avatarId: avatarIdRaw,
      isHost: record.players.length === 0,
      connected: true,
      joinedAt: Date.now(),
      sips: 0,
      mood: null
    };

    record.players.push(newPlayer);
    record.tokensByPlayerId.set(playerId, sessionToken);
    record.lastSeenByPlayerId.set(playerId, Date.now());
    if (record.gameState && record.gameState.turnPlayerId === '') {
      record.gameState.turnPlayerId = newPlayer.id;
    }
    this.updateEmptyTimestamp(record);
    this.pushFeed(
      record,
      'system',
      `${newPlayer.nickname} đã tham gia bàn chơi!`,
      newPlayer
    );
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return {
      ok: true,
      playerId,
      sessionToken,
      room: this.toSnapshot(record, playerId)
    };
  }

  rejoinRoom(
    rawCode: string,
    playerId: string,
    sessionToken: string
  ): JoinRoomResult {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Mã phòng không tồn tại.'
      };
    }

    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Phòng chơi không tồn tại hoặc đã đóng.'
      };
    }

    const expectedToken = record.tokensByPlayerId.get(playerId);
    const player = record.players.find((p) => p.id === playerId);
    if (!expectedToken || expectedToken !== sessionToken || !player) {
      return {
        ok: false,
        code: 'SESSION_EXPIRED',
        message: 'Phiên kết nối không còn hợp lệ, hãy tham gia lại.'
      };
    }

    player.connected = true;
    record.lastSeenByPlayerId.set(playerId, Date.now());
    this.updateEmptyTimestamp(record);

    if (player.isHost) {
      this.clearHostTimer(record);
    }

    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return {
      ok: true,
      playerId,
      sessionToken,
      room: this.toSnapshot(record, playerId)
    };
  }

  handleDisconnect(
    rawCode: string,
    playerId: string,
    onHostFailover?: (room: RoomSnapshot) => void
  ): RoomSnapshot | null {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return null;
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player || !player.connected) {
      return null;
    }

    player.connected = false;
    this.updateEmptyTimestamp(record);

    if (player.isHost) {
      const hasOtherConnected = record.players.some(
        (p) => p.id !== player.id && p.connected
      );
      if (hasOtherConnected) {
        this.clearHostTimer(record);
        record.hostDisconnectTimer = setTimeout(() => {
          record.hostDisconnectTimer = null;
          const current = this.rooms.get(code);
          if (!current) {
            return;
          }
          const oldHost = current.players.find((p) => p.id === playerId);
          if (!oldHost || !oldHost.isHost || oldHost.connected) {
            return;
          }
          const promoted = this.promoteNextHost(current, playerId);
          if (promoted) {
            current.stateVersion += 1;
            this.schedulePersistIfStateful(code);
            onHostFailover?.(this.toSnapshot(current));
          }
        }, HOST_FAILOVER_DELAY_MS);
        record.hostDisconnectTimer.unref();
      }
    }

    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);
    return this.toSnapshot(record);
  }

  leaveRoom(rawCode: string, playerId: string): RoomSnapshot | null {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return null;
    }

    const idx = record.players.findIndex((p) => p.id === playerId);
    if (idx < 0) {
      return null;
    }

    const leaving = record.players[idx];
    const remaining = record.players.filter((p) => p.id !== playerId);

    cleanupRemovedPlayerFromGame(
      record,
      record.privateState,
      playerId,
      remaining,
      this.buildGameContext(record)
    );

    record.players = remaining;
    record.tokensByPlayerId.delete(playerId);
    record.cheersCooldownByPlayerId.delete(playerId);
    record.lastSeenByPlayerId.delete(playerId);

    if (leaving.isHost) {
      this.clearHostTimer(record);
      if (remaining.length > 0) {
        this.promoteNextHost(record);
      }
    }

    if (remaining.length === 0) {
      this.clearReflexTimer(record);
      record.phase = 'lobby';
      record.activeGameId = null;
      record.gameState = null;
      record.privateState = {
        ...createEmptyPrivateState(),
        reflexBeatMs: this.reflexBeatMs
      };
    }

    this.pushFeed(record, 'system', `${leaving.nickname} đã rời khỏi bàn.`);
    this.updateEmptyTimestamp(record);
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return this.toSnapshot(record);
  }

  partyCheers(
    rawCode: string,
    playerId: string,
    targetPlayerId?: string
  ): CheersResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Bạn không thuộc phòng này.'
      };
    }

    const now = Date.now();
    const lastCheers = record.cheersCooldownByPlayerId.get(playerId) ?? 0;
    if (now - lastCheers < CHEERS_COOLDOWN_MS) {
      return {
        ok: false,
        code: 'RATE_LIMITED',
        message: 'Chậm lại chút nha, đợi 2 giây rồi hô 1-2-3 Zô! tiếp.'
      };
    }

    let target: Player | undefined;
    if (targetPlayerId !== undefined) {
      target = record.players.find((p) => p.id === targetPlayerId);
      if (!target) {
        return {
          ok: false,
          code: 'INVALID_ACTION',
          message: 'Không tìm thấy người bạn muốn cụng ly.'
        };
      }
    }

    record.cheersCooldownByPlayerId.set(playerId, now);

    const label = target
      ? `${player.nickname} hô 1-2-3 Zô! cùng ${target.nickname}`
      : `${player.nickname} hô 1-2-3 Zô! cùng cả bàn`;

    const cheers: CheersEvent = {
      id: this.createId('cheers'),
      fromPlayerId: player.id,
      fromNickname: player.nickname,
      ...(target
        ? { targetPlayerId: target.id, targetNickname: target.nickname }
        : {}),
      label,
      createdAt: now
    };

    record.lastCheers = cheers;
    record.partyStats.cheersByPlayerId[player.id] =
      (record.partyStats.cheersByPlayerId[player.id] ?? 0) + 1;
    this.pushFeed(record, 'cheers', label, player);
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return {
      ok: true,
      cheers,
      room: this.toSnapshot(record, playerId)
    };
  }

  partyReact(
    rawCode: string,
    playerId: string,
    kindRaw: unknown
  ): ReactionResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Bạn không thuộc phòng này.'
      };
    }

    if (!isValidReactionKind(kindRaw)) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: 'Biểu cảm không hợp lệ.'
      };
    }

    const now = Date.now();
    const prevAt = record.reactionCooldownByPlayerId.get(playerId) ?? 0;
    if (now - prevAt < REACTION_COOLDOWN_MS) {
      return {
        ok: false,
        code: 'RATE_LIMITED',
        message: 'Đợi một chút trước khi thả cảm xúc tiếp nhé!'
      };
    }

    record.reactionCooldownByPlayerId.set(playerId, now);
    const label =
      REACTION_OPTIONS.find((item) => item.id === kindRaw)?.label ?? kindRaw;

    const reaction: ReactionEvent = {
      id: this.createId('react'),
      kind: kindRaw as ReactionKind,
      label,
      fromPlayerId: player.id,
      fromNickname: player.nickname,
      createdAt: now
    };
    record.lastReaction = reaction;
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return {
      ok: true,
      reaction,
      room: this.toSnapshot(record, playerId)
    };
  }

  partySetNonAlcoholic(
    rawCode: string,
    playerId: string,
    nonAlcoholicRaw: unknown
  ): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Bạn không thuộc phòng này.'
      };
    }

    if (typeof nonAlcoholicRaw !== 'boolean') {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: 'Giá trị chế độ nước ngọt không hợp lệ.'
      };
    }

    player.nonAlcoholic = nonAlcoholicRaw;
    this.pushFeed(
      record,
      'system',
      nonAlcoholicRaw
        ? `${player.nickname} bật chế độ Nước ngọt / Lái xe.`
        : `${player.nickname} chuyển lại chế độ đồ uống thường.`,
      player
    );
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  partySubmitInsideJoke(
    rawCode: string,
    playerId: string,
    targetGameRaw: unknown,
    textRaw: unknown,
    todModeRaw?: unknown
  ): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Bạn không thuộc phòng này.'
      };
    }

    if (!isValidInsideJokeTarget(targetGameRaw)) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: 'Trò chơi nhận câu bí mật không hợp lệ.'
      };
    }

    const validated = validateBoundedText(
      textRaw,
      MAX_CUSTOM_PROMPT_LENGTH,
      'Câu hỏi bí mật'
    );
    if (!validated.ok) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: validated.error
      };
    }

    const pool = record.privateState.insideJokePool;
    const totalCount =
      pool.most_likely.length +
      pool.truth_or_dare.length +
      pool.never_have_i_ever.length;
    if (totalCount >= MAX_INSIDE_JOKES_PER_ROOM) {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: `Hũ câu bí mật của bàn đã đạt tối đa ${MAX_INSIDE_JOKES_PER_ROOM} câu.`
      };
    }

    if (targetGameRaw === 'most_likely') {
      pool.most_likely.push({
        id: this.createId('joke-ml'),
        text: formatMostLikelyPrompt(validated.value)
      });
    } else if (targetGameRaw === 'never_have_i_ever') {
      pool.never_have_i_ever.push({
        id: this.createId('joke-nhie'),
        text: formatNeverHaveIEverPrompt(validated.value)
      });
    } else {
      const mode: 'truth' | 'dare' = todModeRaw === 'truth' ? 'truth' : 'dare';
      pool.truth_or_dare.push({
        id: this.createId('joke-tod'),
        type: mode,
        text: formatTruthOrDarePrompt(validated.value, mode)
      });
    }

    const gameLabel =
      targetGameRaw === 'most_likely'
        ? 'Ai Là Người...?'
        : targetGameRaw === 'never_have_i_ever'
          ? 'Tôi Chưa Từng...'
          : 'Thật Hay Thách';
    this.pushFeed(
      record,
      'system',
      `Một thành viên ẩn danh vừa thả 1 câu bí mật vào hũ "${gameLabel}".`
    );
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  partySpinPicker(
    rawCode: string,
    playerId: string,
    reasonRaw?: unknown,
    powerRaw?: unknown
  ): PickerResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Bạn không thuộc phòng này.'
      };
    }

    const connected = record.players.filter((p) => p.connected);
    const candidates = connected.length > 0 ? connected : record.players;
    const chosen = candidates[crypto.randomInt(0, candidates.length)] ?? player;
    const reasonText =
      typeof reasonRaw === 'string' && reasonRaw.trim().length > 0
        ? reasonRaw.trim().slice(0, 60)
        : 'Vòng quay ngẫu nhiên';
    const powerValue =
      typeof powerRaw === 'number' && Number.isFinite(powerRaw)
        ? Math.max(10, Math.min(100, Math.round(powerRaw)))
        : 50;

    const picker: PickerEvent = {
      id: this.createId('pick'),
      triggeredByPlayerId: player.id,
      triggeredByNickname: player.nickname,
      chosenPlayerId: chosen.id,
      chosenNickname: chosen.nickname,
      reason: reasonText,
      candidateNames: candidates.map((p) => p.nickname),
      power: powerValue,
      createdAt: Date.now()
    };

    record.lastPicker = picker;
    this.pushFeed(
      record,
      'system',
      `Vòng quay gọi tên ${chosen.nickname} (${reasonText})!`,
      player
    );
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return {
      ok: true,
      picker,
      room: this.toSnapshot(record, playerId)
    };
  }

  partyShout(
    rawCode: string,
    playerId: string,
    messageRaw: unknown
  ): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Bạn không thuộc phòng này.'
      };
    }

    const validated = validateBoundedText(
      messageRaw,
      MAX_SHOUT_LENGTH,
      'Lời nhắn'
    );
    if (!validated.ok) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: validated.error
      };
    }

    this.pushFeed(record, 'shout', validated.value, player);
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  partySetMood(
    rawCode: string,
    playerId: string,
    moodRaw: unknown
  ): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Bạn không thuộc phòng này.'
      };
    }

    if (!isValidMoodId(moodRaw)) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: 'Trạng thái không hợp lệ.'
      };
    }

    player.mood = moodRaw as MoodId | null;
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  partyAddSip(
    rawCode: string,
    playerId: string,
    delta: unknown
  ): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Bạn không thuộc phòng này.'
      };
    }

    if (delta !== 1 && delta !== 2) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: 'Số ngụm cộng tay chỉ hỗ trợ +1 hoặc +2.'
      };
    }

    player.sips += delta;
    this.pushFeed(
      record,
      'sip',
      `${player.nickname} vừa tự cộng +${delta} ngụm.`,
      player
    );
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  hostStartGame(
    rawCode: string,
    playerId: string,
    gameIdRaw: unknown,
    options?: StartGameOptions
  ): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player || !player.isHost) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ chủ phòng mới có thể bắt đầu trò chơi.'
      };
    }

    if (!isValidGameId(gameIdRaw)) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: 'Trò chơi không hợp lệ.'
      };
    }

    this.clearReflexTimer(record);
    if (!player.connected) {
      player.connected = true;
      this.updateEmptyTimestamp(record);
    }
    record.lastSeenByPlayerId.set(playerId, Date.now());
    const preservedJokes = record.privateState.insideJokePool;
    record.privateState = {
      ...createEmptyPrivateState(),
      insideJokePool: preservedJokes,
      reflexBeatMs: this.reflexBeatMs
    };
    record.activeGameId = gameIdRaw;
    record.phase = 'playing';
    record.gameState = createInitialGameState(
      record,
      record.privateState,
      gameIdRaw,
      options
    );

    const catalogEntry = GAME_CATALOG.find((g) => g.id === gameIdRaw);
    this.pushFeed(
      record,
      'system',
      `Chủ phòng bắt đầu ván ${catalogEntry ? catalogEntry.title : gameIdRaw}!`,
      player
    );
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  hostEndToLobby(rawCode: string, playerId: string): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player || !player.isHost) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ chủ phòng mới có thể quay lại sảnh.'
      };
    }

    this.clearReflexTimer(record);
    const preservedJokes = record.privateState.insideJokePool;
    record.phase = 'lobby';
    record.activeGameId = null;
    record.gameState = null;
    record.privateState = {
      ...createEmptyPrivateState(),
      insideJokePool: preservedJokes,
      reflexBeatMs: this.reflexBeatMs
    };
    this.pushFeed(
      record,
      'system',
      `${player.nickname} đưa cả bàn quay lại sảnh chọn game.`,
      player
    );
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  hostReplayGame(rawCode: string, playerId: string): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player || !player.isHost) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ chủ phòng mới có thể chơi lại.'
      };
    }

    if (!record.activeGameId) {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Chưa có trò chơi nào được chọn để chơi lại.'
      };
    }

    const preservedOptions: StartGameOptions = {};
    if (record.gameState?.gameId === 'truth_or_dare') {
      preservedOptions.intensity = record.gameState.intensity;
    } else if (record.gameState?.gameId === 'undercover_spy') {
      const sc = record.gameState.spyCount;
      preservedOptions.spyCount = sc === 1 || sc === 2 || sc === 3 ? sc : undefined;
      preservedOptions.includeMrWhite = record.gameState.hasMrWhite;
    } else if (record.gameState?.gameId === 'deep_talk') {
      preservedOptions.topic = record.gameState.topic;
      preservedOptions.depth = record.gameState.depth;
    }

    this.clearReflexTimer(record);
    if (!player.connected) {
      player.connected = true;
      this.updateEmptyTimestamp(record);
    }
    record.lastSeenByPlayerId.set(playerId, Date.now());
    const preservedJokes = record.privateState.insideJokePool;
    record.privateState = {
      ...createEmptyPrivateState(),
      insideJokePool: preservedJokes,
      reflexBeatMs: this.reflexBeatMs
    };
    record.phase = 'playing';
    record.gameState = createInitialGameState(
      record,
      record.privateState,
      record.activeGameId,
      preservedOptions
    );

    const catalogEntry = GAME_CATALOG.find((g) => g.id === record.activeGameId);
    this.pushFeed(
      record,
      'system',
      `Chủ phòng mở ván mới: ${catalogEntry ? catalogEntry.title : record.activeGameId}!`,
      player
    );
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  hostNextTurn(rawCode: string, playerId: string): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player || !player.isHost) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ chủ phòng mới có thể qua lượt nhanh.'
      };
    }

    const advanced = advanceTurnByHost(
      record,
      record.privateState,
      this.buildGameContext(record)
    );
    if (!advanced) {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Hiện không có lượt chơi đang mở.'
      };
    }

    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);
    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  hostKick(
    rawCode: string,
    playerId: string,
    targetPlayerId: string
  ): KickResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player || !player.isHost) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ chủ phòng mới có quyền mời người chơi ra ngoài.'
      };
    }

    if (targetPlayerId === playerId) {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Chủ phòng không thể tự kick chính mình.'
      };
    }

    const target = record.players.find((p) => p.id === targetPlayerId);
    if (!target) {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Không tìm thấy người chơi cần mời ra.'
      };
    }

    const remaining = record.players.filter((p) => p.id !== targetPlayerId);
    cleanupRemovedPlayerFromGame(
      record,
      record.privateState,
      targetPlayerId,
      remaining,
      this.buildGameContext(record)
    );

    record.players = remaining;
    record.tokensByPlayerId.delete(targetPlayerId);
    record.cheersCooldownByPlayerId.delete(targetPlayerId);
    record.lastSeenByPlayerId.delete(targetPlayerId);
    this.pushFeed(
      record,
      'system',
      `${target.nickname} đã được chủ phòng mời rời bàn.`,
      player
    );
    this.updateEmptyTimestamp(record);
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return {
      ok: true,
      kickedPlayer: { ...target },
      room: this.toSnapshot(record, playerId)
    };
  }

  hostTransferHost(
    rawCode: string,
    playerId: string,
    targetPlayerId: string
  ): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player || !player.isHost) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ chủ phòng mới có thể chuyển quyền.'
      };
    }

    if (targetPlayerId === playerId) {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Bạn đang là chủ phòng rồi.'
      };
    }

    const target = record.players.find((p) => p.id === targetPlayerId);
    if (!target) {
      return {
        ok: false,
        code: 'INVALID_ACTION',
        message: 'Không tìm thấy người chơi được chọn.'
      };
    }

    player.isHost = false;
    target.isHost = true;
    this.clearHostTimer(record);
    this.pushFeed(
      record,
      'system',
      `${player.nickname} đã chuyển quyền chủ phòng cho ${target.nickname}.`,
      player
    );
    record.stateVersion += 1;
    this.schedulePersistIfStateful(code);

    return { ok: true, room: this.toSnapshot(record, playerId) };
  }

  applyGameAction(
    rawCode: string,
    playerId: string,
    action: GameAction
  ): RoomUpdateResult {
    const code = normalizeRoomCode(rawCode);
    const record = this.rooms.get(code);
    if (!record) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: 'Không tìm thấy phòng chơi.'
      };
    }

    const player = record.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Bạn không thuộc phòng này.'
      };
    }

    const result = dispatchGameAction(
      record,
      record.privateState,
      player,
      action,
      this.buildGameContext(record)
    );

    if (!result.ok) {
      return result;
    }

    if (result.changed) {
      record.stateVersion += 1;
      this.schedulePersistIfStateful(code);
    }

    return {
      ok: true,
      changed: result.changed,
      room: this.toSnapshot(record, playerId)
    };
  }

  sweepEmptyRooms(maxEmptyMs = DEFAULT_EMPTY_ROOM_TTL_MS): number {
    const now = Date.now();
    let deleted = 0;
    for (const [code, record] of this.rooms.entries()) {
      if (record.emptySince !== null && now - record.emptySince > maxEmptyMs) {
        this.clearHostTimer(record);
        this.clearReflexTimer(record);
        this.rooms.delete(code);
        if (!this.serverlessMode && this.persistence.name !== 'memory') {
          void this.persistence.deleteRoom(code);
        }
        deleted += 1;
      }
    }
    return deleted;
  }

  dispose(): void {
    for (const record of this.rooms.values()) {
      this.clearHostTimer(record);
      this.clearReflexTimer(record);
    }
    this.rooms.clear();
  }
}
