import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, RotateCcw, WifiOff, X } from 'lucide-react';
import { CHEERS_COOLDOWN_MS } from '../../shared/constants';
import type {
  AvatarId,
  CheersEvent,
  GameAction,
  GameId,
  InsideJokeTargetGame,
  PickerEvent,
  RoomSnapshot,
  StartGameOptions
} from '../../shared/types';
import { normalizeRoomCode, validateNickname } from '../../shared/validation';
import { CheersOverlay } from './components/CheersOverlay';
import { GameStage } from './components/GameStage';
import { HostControlsModal } from './components/HostControlsModal';
import { JoinRoomModal } from './components/JoinRoomModal';
import { LandingView } from './components/LandingView';
import { LobbyView } from './components/LobbyView';
import { PartyDock } from './components/PartyDock';
import { PlayersDrawer } from './components/PlayersDrawer';
import { QuickPickerOverlay } from './components/QuickPickerOverlay';
import { ShareDrawer } from './components/ShareDrawer';
import { TopBar } from './components/TopBar';
import {
  clearSession,
  extractRoomCodeFromLocation,
  getLastSession,
  loadProfile,
  loadSession,
  saveProfile,
  saveSession,
  type SavedSession,
  updateBrowserRoomUrl
} from './lib/session';
import { isSoundEnabled, setSoundEnabled, sfx, unlockAudio } from './lib/soundHaptics';
import { isInAppWebView, useRoomWakeLock } from './lib/wakeLock';
import { wsClient, type WsStatus } from './lib/wsClient';

interface CreateRoomResponse {
  roomCode: string;
  playerId: string;
  sessionToken: string;
  room: RoomSnapshot;
  error?: string;
}

export function App() {
  const initialProfile = useRef(loadProfile());
  const initialUrlCode = useRef(extractRoomCodeFromLocation());

  const [nickname, setNickname] = useState(initialProfile.current.nickname);
  const [avatarId, setAvatarId] = useState<AvatarId>(initialProfile.current.avatarId);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());

  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<WsStatus>('disconnected');

  const [savedSession, setSavedSession] = useState<SavedSession | null>(() => {
    if (initialUrlCode.current) {
      return loadSession(initialUrlCode.current);
    }
    return getLastSession();
  });

  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState<boolean>(() => {
    const code = initialUrlCode.current;
    return Boolean(code && !loadSession(code));
  });
  const [joinInitialCode, setJoinInitialCode] = useState<string>(
    initialUrlCode.current ?? ''
  );

  const [landingError, setLandingError] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [tabPaused, setTabPaused] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(() =>
    wsClient.getStorageWarning()
  );
  const [dismissedStorageWarning, setDismissedStorageWarning] = useState(false);
  const [dismissedWebViewTip, setDismissedWebViewTip] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [playersOpen, setPlayersOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [hostControlsOpen, setHostControlsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [activeCheers, setActiveCheers] = useState<CheersEvent | null>(null);
  const [activePicker, setActivePicker] = useState<PickerEvent | null>(null);
  const [cheersCooling, setCheersCooling] = useState(false);

  const activeSessionRef = useRef<SavedSession | null>(null);
  const pendingJoinCodeRef = useRef<string | null>(null);
  const nicknameRef = useRef(nickname);
  const avatarIdRef = useRef(avatarId);
  nicknameRef.current = nickname;
  avatarIdRef.current = avatarId;
  const cheersHideTimerRef = useRef<number | null>(null);
  const cheersCooldownTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const joinTimeoutRef = useRef<number | null>(null);

  const showWebViewTip = isInAppWebView() && !dismissedWebViewTip;
  useRoomWakeLock(Boolean(room && myPlayerId) && !tabPaused);

  useEffect(() => {
    const onFirstTouch = () => {
      unlockAudio();
    };
    window.addEventListener('pointerdown', onFirstTouch, { once: true, passive: true });
    window.addEventListener('keydown', onFirstTouch, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstTouch);
      window.removeEventListener('keydown', onFirstTouch);
    };
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      if (next) {
        unlockAudio();
        sfx.tap();
      }
      return next;
    });
  }, []);

  const showBannerError = useCallback((message: string) => {
    setBannerError(message);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setBannerError(null);
      bannerTimerRef.current = null;
    }, 4500);
  }, []);

  const handleNicknameChange = useCallback(
    (value: string) => {
      setNickname(value);
      setLandingError(null);
      setJoinError(null);
      saveProfile({ nickname: value, avatarId });
    },
    [avatarId]
  );

  const handleAvatarChange = useCallback(
    (value: AvatarId) => {
      setAvatarId(value);
      saveProfile({ nickname, avatarId: value });
    },
    [nickname]
  );

  const resetToLanding = useCallback((clearRoomCode?: string) => {
    if (clearRoomCode) {
      clearSession(clearRoomCode);
    }
    if (joinTimeoutRef.current !== null) {
      window.clearTimeout(joinTimeoutRef.current);
      joinTimeoutRef.current = null;
    }
    activeSessionRef.current = null;
    pendingJoinCodeRef.current = null;
    wsClient.disconnect();
    setTabPaused(false);
    setRoom(null);
    setMyPlayerId(null);
    setPlayersOpen(false);
    setShareOpen(false);
    setHostControlsOpen(false);
    setPickerOpen(false);
    setActivePicker(null);
    setJoining(false);
    setCreating(false);
    setSavedSession(getLastSession());
    updateBrowserRoomUrl(null);
  }, []);

  const startRejoin = useCallback((session: SavedSession) => {
    wsClient.disconnect();
    setTabPaused(false);
    activeSessionRef.current = session;
    pendingJoinCodeRef.current = null;
    setMyPlayerId(session.playerId);
    wsClient.clearPendingQueue();
    wsClient.setRejoinCredentials({
      roomCode: session.roomCode,
      playerId: session.playerId,
      sessionToken: session.sessionToken
    });
    wsClient.send({
      type: 'room:rejoin',
      roomCode: session.roomCode,
      playerId: session.playerId,
      sessionToken: session.sessionToken
    });
    wsClient.connect();
  }, []);

  useEffect(() => {
    const unsubStatus = wsClient.onStatusChange(setWsStatus);
    const unsubWarning = wsClient.onStorageWarning(setStorageWarning);

    const unsubMessage = wsClient.onMessage((msg) => {
      switch (msg.type) {
        case 'room:welcome': {
          if (joinTimeoutRef.current !== null) {
            window.clearTimeout(joinTimeoutRef.current);
            joinTimeoutRef.current = null;
          }
          const meInRoom = msg.room.players.find((p) => p.id === msg.playerId);
          const nextSession: SavedSession = {
            roomCode: msg.room.code,
            playerId: msg.playerId,
            sessionToken: msg.sessionToken,
            nickname: meInRoom?.nickname ?? nicknameRef.current.trim(),
            avatarId: meInRoom?.avatarId ?? avatarIdRef.current
          };
          saveSession(nextSession);
          activeSessionRef.current = nextSession;
          pendingJoinCodeRef.current = null;

          setTabPaused(false);
          setSavedSession(nextSession);
          setMyPlayerId(msg.playerId);
          setRoom(msg.room);
          setJoinModalOpen(false);
          setJoining(false);
          setJoinError(null);
          setLandingError(null);
          updateBrowserRoomUrl(msg.room.code);
          break;
        }

        case 'room:state': {
          setRoom((prev) => {
            if (
              prev &&
              prev.code === msg.room.code &&
              msg.room.stateVersion < prev.stateVersion
            ) {
              return prev;
            }
            return msg.room;
          });
          break;
        }

        case 'party:cheers_burst': {
          sfx.cheers();
          setActiveCheers(msg.cheers);
          if (cheersHideTimerRef.current !== null) {
            window.clearTimeout(cheersHideTimerRef.current);
          }
          cheersHideTimerRef.current = window.setTimeout(() => {
            setActiveCheers(null);
            cheersHideTimerRef.current = null;
          }, 2600);
          break;
        }

        case 'party:reaction_burst': {
          break;
        }

        case 'party:picker_result': {
          setActivePicker(msg.picker);
          setPickerOpen(true);
          break;
        }

        case 'room:kicked': {
          const code = activeSessionRef.current?.roomCode;
          resetToLanding(code);
          showBannerError(msg.reason || 'Bạn đã được mời khỏi bàn tiệc.');
          break;
        }

        case 'error': {
          if (joinTimeoutRef.current !== null) {
            window.clearTimeout(joinTimeoutRef.current);
            joinTimeoutRef.current = null;
          }
          if (pendingJoinCodeRef.current) {
            pendingJoinCodeRef.current = null;
            setJoining(false);
            setJoinError(msg.message);
            wsClient.disconnect();
            return;
          }

          if (msg.code === 'TAB_REPLACED') {
            setTabPaused(true);
            return;
          }

          if (msg.code === 'STORAGE_UNAVAILABLE') {
            showBannerError(
              msg.message || 'Kết nối lưu trữ tạm thời gián đoạn, hệ thống đang thử lại.'
            );
            return;
          }

          if (
            (msg.code === 'SESSION_EXPIRED' || msg.code === 'ROOM_NOT_FOUND') &&
            activeSessionRef.current
          ) {
            const failedCode = activeSessionRef.current.roomCode;
            resetToLanding(failedCode);
            if (msg.code === 'SESSION_EXPIRED') {
              setJoinInitialCode(failedCode);
              setJoinModalOpen(true);
              setJoinError('Phiên cũ đã hết hạn, bạn nhập tên để vào lại bàn nhé.');
            } else {
              showBannerError('Bàn tiệc này không còn hoạt động.');
            }
            return;
          }

          showBannerError(msg.message);
          break;
        }

        case 'pong':
          break;
      }
    });

    // Auto-rejoin if opened directly via /room/CODE or /?room=CODE with saved session
    const urlCode = initialUrlCode.current;
    if (urlCode) {
      const existing = loadSession(urlCode);
      if (existing) {
        startRejoin(existing);
      }
    }

    return () => {
      unsubStatus();
      unsubWarning();
      unsubMessage();
      wsClient.disconnect();
      if (cheersHideTimerRef.current !== null) {
        window.clearTimeout(cheersHideTimerRef.current);
      }
      if (cheersCooldownTimerRef.current !== null) {
        window.clearTimeout(cheersCooldownTimerRef.current);
      }
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      if (joinTimeoutRef.current !== null) {
        window.clearTimeout(joinTimeoutRef.current);
      }
    };
  }, [resetToLanding, showBannerError, startRejoin]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!room || room.phase !== 'playing' || !room.gameState) {
      document.body.dataset.vibe = 'lobby';
      return;
    }
    const gs = room.gameState;
    if (gs.gameId === 'truth_or_dare') {
      document.body.dataset.vibe = gs.intensity === 'spicy' ? 'tod_spicy' : 'tod_chill';
    } else {
      document.body.dataset.vibe = gs.gameId;
    }
  }, [room]);

  useEffect(() => {
    if (room || !savedSession || initialUrlCode.current) return;
    let active = true;
    fetch(`/api/rooms/${encodeURIComponent(savedSession.roomCode)}`, {
      cache: 'no-store'
    })
      .then((res) => {
        if (!active) return;
        if (res.status === 404) {
          clearSession(savedSession.roomCode);
          setSavedSession(null);
        }
      })
      .catch(() => {
        // Ignore network check error
      });
    return () => {
      active = false;
    };
  }, [room, savedSession]);

  const handleCreateRoom = async () => {
    const check = validateNickname(nickname);
    if (!check.ok) {
      setLandingError(check.error);
      return;
    }

    setCreating(true);
    setLandingError(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: check.value, avatarId }),
        signal: controller.signal
      });
      const data = (await res.json().catch(() => ({}))) as CreateRoomResponse & {
        message?: string;
      };
      if (!res.ok) {
        setLandingError(
          data.error ??
            data.message ??
            'Không thể mở bàn lúc này. Thử lại nhé.'
        );
        setCreating(false);
        return;
      }

      const session: SavedSession = {
        roomCode: data.roomCode,
        playerId: data.playerId,
        sessionToken: data.sessionToken,
        nickname: check.value,
        avatarId
      };
      saveSession(session);
      setSavedSession(session);
      setRoom(data.room);
      setMyPlayerId(data.playerId);
      updateBrowserRoomUrl(data.roomCode);
      setCreating(false);
      startRejoin(session);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setLandingError('Kết nối quá lâu (12 giây). Vui lòng thử lại.');
      } else {
        setLandingError('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
      }
      setCreating(false);
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const handleJoinRoom = (rawCode: string) => {
    const check = validateNickname(nickname);
    if (!check.ok) {
      setJoinError(check.error);
      return;
    }
    const code = normalizeRoomCode(rawCode);
    setJoining(true);
    setJoinError(null);
    setTabPaused(false);
    activeSessionRef.current = null;
    pendingJoinCodeRef.current = code;
    wsClient.setRejoinCredentials(null);
    wsClient.clearPendingQueue();
    wsClient.send({
      type: 'room:join',
      roomCode: code,
      nickname: check.value,
      avatarId
    });
    wsClient.connect();

    if (joinTimeoutRef.current !== null) {
      window.clearTimeout(joinTimeoutRef.current);
    }
    joinTimeoutRef.current = window.setTimeout(() => {
      joinTimeoutRef.current = null;
      if (pendingJoinCodeRef.current === code) {
        pendingJoinCodeRef.current = null;
        setJoining(false);
        wsClient.disconnect();
        setJoinError('Hết thời gian kết nối (12 giây). Kiểm tra mạng rồi thử lại.');
      }
    }, 12_000);
  };

  const handleLeaveRoom = () => {
    const currentCode = room?.code ?? activeSessionRef.current?.roomCode;
    wsClient.send({ type: 'room:leave' });
    resetToLanding(currentCode);
  };

  const handleCheers = () => {
    if (cheersCooling) return;
    wsClient.send({ type: 'party:cheers' });
    setCheersCooling(true);
    if (cheersCooldownTimerRef.current !== null) {
      window.clearTimeout(cheersCooldownTimerRef.current);
    }
    cheersCooldownTimerRef.current = window.setTimeout(() => {
      setCheersCooling(false);
      cheersCooldownTimerRef.current = null;
    }, CHEERS_COOLDOWN_MS);
  };

  const handleStartGame = (
    gameId: GameId,
    options?: StartGameOptions
  ) => {
    wsClient.send({ type: 'host:start_game', gameId, options });
  };

  const handleGameAction = (action: GameAction) => {
    wsClient.send({ type: 'game:action', action });
  };

  const handleNextTurn = () => {
    wsClient.send({ type: 'host:next_turn' });
  };

  const handleReplayGame = () => {
    wsClient.send({ type: 'host:replay_game' });
  };

  const handleEndToLobby = () => {
    wsClient.send({ type: 'host:end_to_lobby' });
  };

  const handleKickPlayer = (targetPlayerId: string) => {
    wsClient.send({ type: 'host:kick', targetPlayerId });
  };

  const handleTransferHost = (targetPlayerId: string) => {
    wsClient.send({ type: 'host:transfer_host', targetPlayerId });
  };

  const handleSubmitInsideJoke = (
    targetGame: InsideJokeTargetGame,
    text: string,
    todMode?: 'truth' | 'dare'
  ) => {
    wsClient.send({ type: 'party:submit_joke', targetGame, text, todMode });
  };

  const handleOpenPickerModal = () => {
    setActivePicker(null);
    setPickerOpen(true);
  };

  const handleSpinPicker = (power: number) => {
    wsClient.send({ type: 'party:spin_picker', power });
  };

  const me = room && myPlayerId ? room.players.find((p) => p.id === myPlayerId) ?? null : null;
  const isKingsCupReflexFocus = Boolean(
    room?.phase === 'playing' &&
      room.gameState?.gameId === 'kings_cup' &&
      room.gameState.reflexRound &&
      room.gameState.currentCard?.rank === '5'
  );

  return (
    <div className="app-shell">
      {room && me && (
        <TopBar
          roomCode={room.code}
          playerCount={room.players.length}
          wsStatus={wsStatus}
          isHost={me.isHost}
          soundEnabled={soundOn}
          onToggleSound={handleToggleSound}
          onOpenShare={() => setShareOpen(true)}
          onOpenPlayers={() => setPlayersOpen(true)}
          onOpenHostControls={() => setHostControlsOpen(true)}
        />
      )}

      <CheersOverlay cheers={activeCheers} />
      <QuickPickerOverlay
        open={pickerOpen}
        players={room?.players ?? []}
        picker={activePicker}
        onSpin={handleSpinPicker}
        onClose={() => {
          setPickerOpen(false);
          setActivePicker(null);
        }}
      />

      <main
        className={`main-stage ${room && me ? 'main-stage--in-room' : ''} ${
          isKingsCupReflexFocus ? 'main-stage--reflex-focus' : ''
        }`}
      >
        {tabPaused && (activeSessionRef.current || savedSession) && (
          <div
            className="toast-banner toast-banner--info"
            role="alert"
            data-testid="tab-replaced-banner"
            style={{ flexWrap: 'wrap', gap: 10 }}
          >
            <span className="row-wrap" style={{ gap: 8, flex: '1 1 220px' }}>
              <AlertTriangle size={16} aria-hidden="true" />
              <span>Bàn chơi đang mở ở một tab hoặc cửa sổ khác.</span>
            </span>
            <button
              type="button"
              className="btn btn-primary"
              style={{ minHeight: 44, paddingInline: 14, fontSize: 13 }}
              onClick={() => {
                const target = activeSessionRef.current ?? savedSession;
                if (target) {
                  startRejoin(target);
                }
              }}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Chơi Tiếp Ở Tab Này</span>
            </button>
          </div>
        )}

        {storageWarning && !dismissedStorageWarning && (
          <div className="toast-banner toast-banner--info" role="status" style={{ gap: 10 }}>
            <span className="row-wrap" style={{ gap: 8, flex: '1 1 200px', fontSize: 13 }}>
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{storageWarning}</span>
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              style={{ minHeight: 44, minWidth: 44 }}
              onClick={() => setDismissedStorageWarning(true)}
              aria-label="Đóng cảnh báo lưu trữ"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {showWebViewTip && !tabPaused && (
          <div
            className="toast-banner toast-banner--info"
            role="status"
            style={{ flexWrap: 'wrap', gap: 8 }}
          >
            <span style={{ fontSize: 13, flex: '1 1 200px' }}>
              Nên mở link bằng Safari / Chrome để giữ kết nối mượt khi khóa màn hình.
            </span>
            <div className="row-wrap" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 44, paddingInline: 12, fontSize: 13 }}
                onClick={() => {
                  const href = typeof window !== 'undefined' ? window.location.href : '';
                  if (href && navigator.clipboard?.writeText) {
                    void navigator.clipboard.writeText(href).then(() => {
                      setCopiedLink(true);
                      window.setTimeout(() => setCopiedLink(false), 2000);
                    });
                  }
                }}
              >
                {copiedLink ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                <span>{copiedLink ? 'Đã chép' : 'Sao chép link'}</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                style={{ minHeight: 44, minWidth: 44 }}
                onClick={() => setDismissedWebViewTip(true)}
                aria-label="Đóng gợi ý trình duyệt"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {room && wsStatus === 'reconnecting' && !tabPaused && (
          <div className="toast-banner toast-banner--info" role="status">
            <span className="row-wrap" style={{ gap: 8 }}>
              <WifiOff size={16} aria-hidden="true" />
              <span>Đang kết nối lại với bàn tiệc...</span>
            </span>
          </div>
        )}

        {bannerError && (
          <div className="toast-banner" role="alert">
            <span>{bannerError}</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => setBannerError(null)}
              aria-label="Đóng thông báo lỗi"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {!room || !me ? (
          <LandingView
            nickname={nickname}
            avatarId={avatarId}
            creating={creating}
            error={landingError}
            savedSession={savedSession}
            isJoinModalOpen={joinModalOpen}
            onNicknameChange={handleNicknameChange}
            onAvatarChange={handleAvatarChange}
            onCreateRoom={handleCreateRoom}
            onOpenJoinModal={() => {
              setJoinError(null);
              setJoinModalOpen(true);
            }}
            onResumeSession={startRejoin}
            onDismissSession={(code) => {
              clearSession(code);
              setSavedSession(null);
            }}
          />
        ) : room.phase === 'lobby' ? (
          <LobbyView
            room={room}
            me={me}
            isHost={me.isHost}
            onStartGame={handleStartGame}
            onSubmitInsideJoke={handleSubmitInsideJoke}
            onSpinPicker={handleOpenPickerModal}
            onOpenShare={() => setShareOpen(true)}
            onOpenPlayers={() => setPlayersOpen(true)}
          />
        ) : (
          <GameStage
            room={room}
            me={me}
            isHost={me.isHost}
            onGameAction={handleGameAction}
            onNextTurn={handleNextTurn}
            onReplayGame={handleReplayGame}
            onEndToLobby={handleEndToLobby}
            onSwitchGame={(gameId) => handleStartGame(gameId)}
          />
        )}
      </main>

      {room && me && !isKingsCupReflexFocus && (
        <PartyDock
          cheersCooling={cheersCooling}
          onCheers={handleCheers}
        />
      )}

      <JoinRoomModal
        open={joinModalOpen}
        initialRoomCode={joinInitialCode}
        nickname={nickname}
        avatarId={avatarId}
        joining={joining}
        error={joinError}
        onNicknameChange={handleNicknameChange}
        onAvatarChange={handleAvatarChange}
        onClose={() => {
          setJoinModalOpen(false);
          setJoinError(null);
          setJoining(false);
          pendingJoinCodeRef.current = null;
          if (!activeSessionRef.current) {
            wsClient.clearPendingQueue();
            wsClient.disconnect();
          }
        }}
        onSubmitJoin={handleJoinRoom}
      />

      {room && me && (
        <>
          <PlayersDrawer
            open={playersOpen}
            players={room.players}
            me={me}
            isHost={me.isHost}
            onClose={() => setPlayersOpen(false)}
            onKickPlayer={handleKickPlayer}
            onTransferHost={handleTransferHost}
            onLeaveRoom={handleLeaveRoom}
          />

          <ShareDrawer
            open={shareOpen}
            roomCode={room.code}
            onClose={() => setShareOpen(false)}
          />

          <HostControlsModal
            open={hostControlsOpen}
            room={room}
            isHost={me.isHost}
            onClose={() => setHostControlsOpen(false)}
            onNextTurn={handleNextTurn}
            onReplayGame={handleReplayGame}
            onEndToLobby={handleEndToLobby}
            onSwitchGame={(gameId) => handleStartGame(gameId)}
            onSpinPicker={handleOpenPickerModal}
            onOpenPlayers={() => setPlayersOpen(true)}
            onLeaveRoom={handleLeaveRoom}
          />
        </>
      )}
    </div>
  );
}
