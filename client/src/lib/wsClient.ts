import type { ClientMessage, ErrorCode, ServerMessage } from '../../../shared/protocol';
import type {
  CheersEvent,
  PickerEvent,
  ReactionEvent,
  RoomSnapshot
} from '../../../shared/types';

export type WsStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

type MessageListener = (msg: ServerMessage) => void;
type StatusListener = (status: WsStatus) => void;
type OpenListener = () => void;
type StorageWarningListener = (warning: string | null) => void;

export interface RejoinCredentials {
  roomCode: string;
  playerId: string;
  sessionToken: string;
}

const KEEPALIVE_INTERVAL_MS = 20_000;
const PONG_TIMEOUT_MS = 10_000;
const WAKEUP_PONG_TIMEOUT_MS = 2_500;
const STALE_SOCKET_MS = 45_000;
const HTTP_TIMEOUT_MS = 8_000;
const BASE_BACKOFF_MS = 600;
const MAX_BACKOFF_MS = 8_000;
const TAB_SYNC_CHANNEL = 'sip-and-spill:tab-sync';
const TAB_SYNC_STORAGE_KEY = 'sip-and-spill:active-tab';

export function buildWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export class PartyWsClient {
  private ws: WebSocket | null = null;
  private status: WsStatus = 'disconnected';
  private shouldReconnect = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private keepaliveTimer: number | null = null;
  private pongTimeoutTimer: number | null = null;

  private transportMode: 'ws' | 'http' | null = null;
  private transportDetectPromise: Promise<'ws' | 'http'> | null = null;
  private storageWarning: string | null = null;
  private auth: RejoinCredentials | null = null;
  private rejoinCredentials: RejoinCredentials | null = null;
  private lastStateVersion: number | null = null;
  private lastCheersId: string | null = null;
  private lastReactionId: string | null = null;
  private lastPickerId: string | null = null;
  private currentRoomSnapshot: RoomSnapshot | null = null;
  private pollTimer: number | null = null;
  private pollInFlight = false;
  private httpDrainInFlight = false;
  private httpRejoinRetryTimer: number | null = null;
  private lifecycleBound = false;
  private hiddenAt: number | null = null;
  private lastMessageAt: number = Date.now();
  private readonly tabId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  private tabChannel: BroadcastChannel | null = null;

  private messageListeners = new Set<MessageListener>();
  private statusListeners = new Set<StatusListener>();
  private openListeners = new Set<OpenListener>();
  private storageWarningListeners = new Set<StorageWarningListener>();
  private pendingQueue: ClientMessage[] = [];

  getStatus(): WsStatus {
    return this.status;
  }

  getStorageWarning(): string | null {
    return this.storageWarning;
  }

  setRejoinCredentials(creds: RejoinCredentials | null): void {
    const changed =
      Boolean(creds) &&
      (this.rejoinCredentials?.roomCode !== creds?.roomCode ||
        this.rejoinCredentials?.playerId !== creds?.playerId ||
        this.rejoinCredentials?.sessionToken !== creds?.sessionToken);
    this.rejoinCredentials = creds ? { ...creds } : null;
    if (creds && changed) {
      this.claimActiveTab(creds.roomCode, creds.playerId);
    }
  }

  onStorageWarning(listener: StorageWarningListener): () => void {
    this.storageWarningListeners.add(listener);
    listener(this.storageWarning);
    return () => {
      this.storageWarningListeners.delete(listener);
    };
  }

  onMessage(listener: MessageListener): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  onStatusChange(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  onOpen(listener: OpenListener): () => void {
    this.openListeners.add(listener);
    return () => {
      this.openListeners.delete(listener);
    };
  }

  private emitMessage(msg: ServerMessage): void {
    this.lastMessageAt = Date.now();
    if (msg.type === 'room:welcome') {
      const nextCreds: RejoinCredentials = {
        roomCode: msg.room.code,
        playerId: msg.playerId,
        sessionToken: msg.sessionToken
      };
      const changed =
        this.rejoinCredentials?.roomCode !== nextCreds.roomCode ||
        this.rejoinCredentials?.playerId !== nextCreds.playerId;
      this.auth = nextCreds;
      this.rejoinCredentials = { ...nextCreds };
      this.lastStateVersion = msg.room.stateVersion;
      this.currentRoomSnapshot = msg.room;
      if (changed) {
        this.claimActiveTab(nextCreds.roomCode, nextCreds.playerId);
      }
    } else if (msg.type === 'room:state') {
      this.lastStateVersion = msg.room.stateVersion;
      this.currentRoomSnapshot = msg.room;
    } else if (msg.type === 'party:cheers_burst') {
      this.lastCheersId = msg.cheers.id;
    } else if (msg.type === 'party:reaction_burst') {
      this.lastReactionId = msg.reaction.id;
    } else if (msg.type === 'party:picker_result') {
      this.lastPickerId = msg.picker.id;
    }

    for (const listener of this.messageListeners) {
      listener(msg);
    }
  }

  private claimActiveTab(roomCode: string, playerId: string): void {
    if (typeof window === 'undefined') return;
    const payload = {
      type: 'tab:claim',
      tabId: this.tabId,
      roomCode,
      playerId,
      at: Date.now()
    };
    try {
      this.tabChannel?.postMessage(payload);
    } catch {
      // Ignore BroadcastChannel errors
    }
    try {
      window.localStorage.setItem(TAB_SYNC_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  private handleTabClaimPayload(raw: unknown): void {
    if (!raw || typeof raw !== 'object') return;
    const data = raw as {
      type?: string;
      tabId?: string;
      roomCode?: string;
      playerId?: string;
    };
    if (data.type !== 'tab:claim' || !data.tabId || data.tabId === this.tabId) {
      return;
    }
    const activeCreds = this.auth ?? this.rejoinCredentials;
    if (!activeCreds || !this.shouldReconnect) {
      return;
    }
    if (
      data.roomCode === activeCreds.roomCode &&
      data.playerId === activeCreds.playerId
    ) {
      this.pauseForOtherTab();
    }
  }

  private pauseForOtherTab(): void {
    this.shouldReconnect = false;
    this.pendingQueue = [];
    this.clearReconnectTimer();
    this.clearPollTimer();
    this.clearHttpRejoinRetryTimer();
    this.stopKeepalive();

    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      try {
        socket.close(1000, 'replaced_by_other_tab');
      } catch {
        // Ignore close errors
      }
    }

    this.setStatus('disconnected');
    this.emitMessage({
      type: 'error',
      code: 'TAB_REPLACED',
      message: 'Bạn vừa mở bàn chơi ở một tab hoặc trình duyệt khác.'
    });
  }

  private bindLifecycleListeners(): void {
    if (this.lifecycleBound || typeof window === 'undefined') {
      return;
    }
    this.lifecycleBound = true;

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.tabChannel = new BroadcastChannel(TAB_SYNC_CHANNEL);
        this.tabChannel.onmessage = (event) => {
          this.handleTabClaimPayload(event.data);
        };
      } catch {
        this.tabChannel = null;
      }
    }

    window.addEventListener('storage', (event) => {
      if (event.key !== TAB_SYNC_STORAGE_KEY || !event.newValue) return;
      try {
        this.handleTabClaimPayload(JSON.parse(event.newValue));
      } catch {
        // Ignore malformed storage message
      }
    });

    const handleWakeup = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        if (this.hiddenAt === null) {
          this.hiddenAt = Date.now();
        }
        return;
      }

      const now = Date.now();
      const wasHiddenMs = this.hiddenAt !== null ? now - this.hiddenAt : 0;
      const staleMs = now - this.lastMessageAt;
      this.hiddenAt = null;

      if (!this.shouldReconnect) return;

      if (this.transportMode === 'http') {
        if (!this.auth && this.rejoinCredentials) {
          this.clearHttpRejoinRetryTimer();
          this.send({ type: 'room:rejoin', ...this.rejoinCredentials });
          return;
        }
        this.clearPollTimer();
        void this.pollHttpState();
        return;
      }

      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        if (wasHiddenMs > STALE_SOCKET_MS || staleMs > STALE_SOCKET_MS) {
          const oldSocket = this.ws;
          this.ws = null;
          this.stopKeepalive();
          this.reconnectAttempts = 0;
          try {
            oldSocket.close(4000, 'stale_wakeup');
          } catch {
            // Ignore close failure
          }
          this.connectWs();
          return;
        }
        this.sendKeepalivePing(WAKEUP_PONG_TIMEOUT_MS);
      } else if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
        this.reconnectAttempts = 0;
        this.clearReconnectTimer();
        this.connectWs();
      }
    };

    document.addEventListener('visibilitychange', handleWakeup);
    window.addEventListener('pageshow', handleWakeup);
    window.addEventListener('focus', handleWakeup);
    window.addEventListener('online', handleWakeup);
  }

  private async detectTransport(): Promise<'ws' | 'http'> {
    if (this.transportMode) {
      return this.transportMode;
    }
    if (!this.transportDetectPromise) {
      this.transportDetectPromise = fetch('/api/config', { cache: 'no-store' })
        .then(async (res) => {
          if (!res.ok) return 'ws' as const;
          const data = (await res.json()) as {
            transport?: unknown;
            storageWarning?: unknown;
          };
          const warning =
            typeof data.storageWarning === 'string' && data.storageWarning.trim()
              ? data.storageWarning.trim()
              : null;
          if (warning !== this.storageWarning) {
            this.storageWarning = warning;
            for (const listener of this.storageWarningListeners) {
              listener(warning);
            }
          }
          return data.transport === 'http' ? ('http' as const) : ('ws' as const);
        })
        .catch(() => 'ws' as const)
        .then((resolved) => {
          this.transportMode = resolved;
          return resolved;
        });
    }
    return this.transportDetectPromise;
  }

  connect(): void {
    this.shouldReconnect = true;
    this.clearReconnectTimer();
    this.bindLifecycleListeners();

    if (this.transportMode === 'http') {
      void this.connectHttp();
      return;
    }

    if (this.transportMode === 'ws') {
      this.connectWs();
      return;
    }

    this.setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');
    void this.detectTransport().then((mode) => {
      if (!this.shouldReconnect) return;
      if (mode === 'http') {
        void this.connectHttp();
      } else {
        this.connectWs();
      }
    });
  }

  private connectWs(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');
    const socket = new WebSocket(buildWsUrl());
    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      this.reconnectAttempts = 0;
      this.lastMessageAt = Date.now();
      this.setStatus('connected');
      this.startKeepalive();

      for (const listener of this.openListeners) {
        listener();
      }

      if (
        this.rejoinCredentials &&
        this.pendingQueue[0]?.type !== 'room:rejoin' &&
        this.pendingQueue[0]?.type !== 'room:join'
      ) {
        socket.send(
          JSON.stringify({
            type: 'room:rejoin',
            ...this.rejoinCredentials
          } satisfies ClientMessage)
        );
      }

      while (this.pendingQueue.length > 0 && socket.readyState === WebSocket.OPEN) {
        const next = this.pendingQueue.shift();
        if (next) {
          socket.send(JSON.stringify(next));
        }
      }
    };

    socket.onmessage = (event) => {
      if (this.ws !== socket) return;
      this.clearPongTimeout();
      if (typeof event.data !== 'string') return;
      try {
        const parsed = JSON.parse(event.data) as ServerMessage;
        this.emitMessage(parsed);
      } catch {
        // Ignore malformed frame
      }
    };

    socket.onerror = () => {
      // onclose handles reconnect scheduling
    };

    socket.onclose = (event) => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.stopKeepalive();

      if (event.code === 4001 || event.code === 4002) {
        if (event.code === 4002) {
          this.pauseForOtherTab();
        } else {
          this.shouldReconnect = false;
          this.setStatus('disconnected');
        }
        return;
      }

      if (!this.shouldReconnect) {
        this.setStatus('disconnected');
        return;
      }

      const delay = Math.min(
        MAX_BACKOFF_MS,
        BASE_BACKOFF_MS * Math.pow(2, this.reconnectAttempts)
      );
      this.reconnectAttempts += 1;
      this.setStatus('reconnecting');
      this.clearReconnectTimer();
      this.reconnectTimer = window.setTimeout(() => {
        this.reconnectTimer = null;
        if (this.shouldReconnect) {
          this.connectWs();
        }
      }, delay);
    };
  }

  private async connectHttp(): Promise<void> {
    if (this.status === 'disconnected') {
      this.setStatus('connecting');
    }
    await this.drainHttpQueue();
    if (this.shouldReconnect && this.auth) {
      this.setStatus('connected');
      this.scheduleNextPoll();
    }
  }

  private getHttpPollIntervalMs(): number {
    const snap = this.currentRoomSnapshot;
    if (snap?.phase === 'playing') {
      if (
        snap.gameState?.gameId === 'kings_cup' &&
        (snap.gameState.reflexRound?.stage === 'arming' ||
          snap.gameState.reflexRound?.stage === 'go')
      ) {
        return 650;
      }
      if (
        snap.gameState?.gameId === 'undercover_spy' &&
        snap.gameState.stage === 'voting'
      ) {
        return 750;
      }
      return 1200;
    }
    return 2500;
  }

  private clearPollTimer(): void {
    if (this.pollTimer !== null) {
      window.clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private scheduleNextPoll(): void {
    this.clearPollTimer();
    if (!this.shouldReconnect || this.transportMode !== 'http' || !this.auth) {
      return;
    }
    this.pollTimer = window.setTimeout(() => {
      this.pollTimer = null;
      void this.pollHttpState();
    }, this.getHttpPollIntervalMs());
  }

  private async pollHttpState(): Promise<void> {
    if (
      !this.shouldReconnect ||
      this.transportMode !== 'http' ||
      !this.auth ||
      this.pollInFlight
    ) {
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) {
      this.scheduleNextPoll();
      return;
    }

    this.pollInFlight = true;
    const { roomCode, playerId, sessionToken } = this.auth;
    try {
      const params = new URLSearchParams();
      if (this.lastStateVersion !== null) {
        params.set('since', String(this.lastStateVersion));
      }
      if (this.lastCheersId) {
        params.set('lastCheersId', this.lastCheersId);
      }
      if (this.lastReactionId) {
        params.set('lastReactionId', this.lastReactionId);
      }
      if (this.lastPickerId) {
        params.set('lastPickerId', this.lastPickerId);
      }
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
      let res: Response;
      try {
        res = await fetch(
          `/api/rooms/${encodeURIComponent(roomCode)}/state?${params.toString()}`,
          {
            headers: {
              'x-player-id': playerId,
              'x-session-token': sessionToken
            },
            cache: 'no-store',
            signal: controller.signal
          }
        );
      } finally {
        window.clearTimeout(timeout);
      }

      if (!this.shouldReconnect || !this.auth || this.auth.roomCode !== roomCode) {
        return;
      }

      if (res.status === 401 || res.status === 404) {
        const body = (await res.json().catch(() => ({}))) as {
          code?: ErrorCode;
          message?: string;
        };
        const code: ErrorCode =
          body.code ?? (res.status === 404 ? 'ROOM_NOT_FOUND' : 'SESSION_EXPIRED');
        this.shouldReconnect = false;
        this.setStatus('disconnected');
        this.emitMessage({
          type: 'error',
          code,
          message: body.message ?? 'Phiên kết nối không còn hợp lệ.'
        });
        return;
      }

      if (!res.ok) {
        this.setStatus('reconnecting');
      } else {
        this.setStatus('connected');
        const data = (await res.json()) as {
          unchanged?: boolean;
          room?: RoomSnapshot;
          latestCheers?: CheersEvent | null;
          latestReaction?: ReactionEvent | null;
          latestPicker?: PickerEvent | null;
        };
        if (
          data.latestCheers &&
          data.latestCheers.id !== this.lastCheersId &&
          Date.now() - data.latestCheers.createdAt < 10_000
        ) {
          this.emitMessage({
            type: 'party:cheers_burst',
            cheers: data.latestCheers
          });
        }
        if (
          data.latestReaction &&
          data.latestReaction.id !== this.lastReactionId &&
          Date.now() - data.latestReaction.createdAt < 10_000
        ) {
          this.emitMessage({
            type: 'party:reaction_burst',
            reaction: data.latestReaction
          });
        }
        if (
          data.latestPicker &&
          data.latestPicker.id !== this.lastPickerId &&
          Date.now() - data.latestPicker.createdAt < 12_000
        ) {
          this.emitMessage({
            type: 'party:picker_result',
            picker: data.latestPicker
          });
        }
        if (!data.unchanged && data.room) {
          this.emitMessage({ type: 'room:state', room: data.room });
        }
      }
    } catch {
      if (this.shouldReconnect) {
        this.setStatus('reconnecting');
      }
    } finally {
      this.pollInFlight = false;
      this.scheduleNextPoll();
    }
  }

  private async dispatchHttpMessage(msg: ClientMessage): Promise<void> {
    if (msg.type === 'ping') return;

    if (msg.type === 'room:join') {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
      let res: Response;
      try {
        res = await fetch(
          `/api/rooms/${encodeURIComponent(msg.roomCode)}/join`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nickname: msg.nickname, avatarId: msg.avatarId }),
            signal: controller.signal
          }
        );
      } finally {
        window.clearTimeout(timeout);
      }
      const data = (await res.json().catch(() => ({}))) as {
        playerId?: string;
        sessionToken?: string;
        room?: RoomSnapshot;
        code?: ErrorCode;
        message?: string;
      };
      if (!res.ok || !data.playerId || !data.sessionToken || !data.room) {
        this.emitMessage({
          type: 'error',
          code: data.code ?? (res.status >= 500 ? 'STORAGE_UNAVAILABLE' : 'INVALID_MESSAGE'),
          message:
            data.message ??
            (res.status >= 500
              ? 'Máy chủ lưu trữ tạm thời bận, vui lòng thử lại sau vài giây.'
              : 'Không thể tham gia phòng lúc này.')
        });
        return;
      }
      this.setStatus('connected');
      this.emitMessage({
        type: 'room:welcome',
        playerId: data.playerId,
        sessionToken: data.sessionToken,
        room: data.room
      });
      this.scheduleNextPoll();
      return;
    }

    if (msg.type === 'room:rejoin') {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
      let res: Response;
      try {
        res = await fetch(
          `/api/rooms/${encodeURIComponent(msg.roomCode)}/rejoin`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              playerId: msg.playerId,
              sessionToken: msg.sessionToken
            }),
            signal: controller.signal
          }
        );
      } catch (err) {
        window.clearTimeout(timeout);
        this.scheduleHttpRejoinRetry(msg);
        throw err;
      } finally {
        window.clearTimeout(timeout);
      }
      const data = (await res.json().catch(() => ({}))) as {
        playerId?: string;
        sessionToken?: string;
        room?: RoomSnapshot;
        code?: ErrorCode;
        message?: string;
      };
      if (res.status >= 500) {
        this.setStatus('reconnecting');
        this.scheduleHttpRejoinRetry(msg);
        return;
      }
      if (!res.ok || !data.playerId || !data.sessionToken || !data.room) {
        this.emitMessage({
          type: 'error',
          code: data.code ?? 'SESSION_EXPIRED',
          message: data.message ?? 'Phiên kết nối đã hết hạn.'
        });
        return;
      }
      this.setStatus('connected');
      this.emitMessage({
        type: 'room:welcome',
        playerId: data.playerId,
        sessionToken: data.sessionToken,
        room: data.room
      });
      this.scheduleNextPoll();
      return;
    }

    if (!this.auth) {
      return;
    }

    const { roomCode, playerId, sessionToken } = this.auth;
    const res = await fetch(
      `/api/rooms/${encodeURIComponent(roomCode)}/message`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-player-id': playerId,
          'x-session-token': sessionToken
        },
        body: JSON.stringify(msg)
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      room?: RoomSnapshot;
      cheers?: CheersEvent;
      reaction?: ReactionEvent;
      picker?: PickerEvent;
      code?: ErrorCode;
      message?: string;
    };

    if (!res.ok) {
      this.emitMessage({
        type: 'error',
        code: data.code ?? 'INVALID_ACTION',
        message: data.message ?? 'Thao tác không thành công.'
      });
      return;
    }

    if (msg.type === 'room:leave') {
      this.auth = null;
      this.clearPollTimer();
      return;
    }

    if (data.cheers) {
      this.emitMessage({ type: 'party:cheers_burst', cheers: data.cheers });
    }
    if (data.reaction) {
      this.emitMessage({ type: 'party:reaction_burst', reaction: data.reaction });
    }
    if (data.picker) {
      this.emitMessage({ type: 'party:picker_result', picker: data.picker });
    }
    if (data.room) {
      this.emitMessage({ type: 'room:state', room: data.room });
    }
    this.scheduleNextPoll();
  }

  private async drainHttpQueue(): Promise<void> {
    if (this.httpDrainInFlight) return;
    this.httpDrainInFlight = true;
    try {
      while (this.pendingQueue.length > 0) {
        const next = this.pendingQueue.shift();
        if (!next) continue;
        try {
          await this.dispatchHttpMessage(next);
        } catch {
          if (this.shouldReconnect) {
            this.setStatus('reconnecting');
          }
        }
      }
    } finally {
      this.httpDrainInFlight = false;
    }
  }

  disconnect(): void {
    this.shouldReconnect = false;
    this.reconnectAttempts = 0;
    this.pendingQueue = [];
    this.auth = null;
    this.rejoinCredentials = null;
    this.lastStateVersion = null;
    this.lastCheersId = null;
    this.lastReactionId = null;
    this.lastPickerId = null;
    this.currentRoomSnapshot = null;
    this.clearReconnectTimer();
    this.clearPollTimer();
    this.clearHttpRejoinRetryTimer();
    this.stopKeepalive();

    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      try {
        socket.close(1000, 'client_disconnect');
      } catch {
        // Ignore close errors
      }
    }
    this.setStatus('disconnected');
  }

  send(message: ClientMessage): boolean {
    if (this.transportMode === 'http') {
      if (message.type !== 'ping') {
        if (this.pendingQueue.length >= 16) {
          this.pendingQueue.shift();
        }
        this.pendingQueue.push(message);
        void this.drainHttpQueue();
      }
      return true;
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
      return true;
    }

    if (message.type !== 'ping') {
      if (this.pendingQueue.length >= 16) {
        this.pendingQueue.shift();
      }
      this.pendingQueue.push(message);
    }
    return false;
  }

  clearPendingQueue(): void {
    this.pendingQueue = [];
  }

  private setStatus(next: WsStatus): void {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }

  private sendKeepalivePing(timeoutMs = PONG_TIMEOUT_MS): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify({ type: 'ping' } satisfies ClientMessage));
      this.clearPongTimeout();
      this.pongTimeoutTimer = window.setTimeout(() => {
        this.pongTimeoutTimer = null;
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          try {
            this.ws.close(4000, 'ping_timeout');
          } catch {
            // Ignore close failure
          }
        }
      }, timeoutMs);
    } catch {
      // Ignore send errors
    }
  }

  private scheduleHttpRejoinRetry(
    msg: Extract<ClientMessage, { type: 'room:rejoin' }>
  ): void {
    this.clearHttpRejoinRetryTimer();
    if (!this.shouldReconnect || !this.rejoinCredentials) {
      return;
    }
    this.httpRejoinRetryTimer = window.setTimeout(() => {
      this.httpRejoinRetryTimer = null;
      if (!this.shouldReconnect || this.auth || !this.rejoinCredentials) {
        return;
      }
      this.send(msg);
    }, 1_400);
  }

  private clearHttpRejoinRetryTimer(): void {
    if (this.httpRejoinRetryTimer !== null) {
      window.clearTimeout(this.httpRejoinRetryTimer);
      this.httpRejoinRetryTimer = null;
    }
  }

  private startKeepalive(): void {
    this.stopKeepalive();
    this.keepaliveTimer = window.setInterval(() => {
      this.sendKeepalivePing();
    }, KEEPALIVE_INTERVAL_MS);
  }

  private stopKeepalive(): void {
    this.clearPongTimeout();
    if (this.keepaliveTimer !== null) {
      window.clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
  }

  private clearPongTimeout(): void {
    if (this.pongTimeoutTimer !== null) {
      window.clearTimeout(this.pongTimeoutTimer);
      this.pongTimeoutTimer = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

export const wsClient = new PartyWsClient();
