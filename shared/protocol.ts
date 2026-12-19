import type {
  AvatarId,
  CheersEvent,
  GameAction,
  GameId,
  InsideJokeTargetGame,
  MoodId,
  PickerEvent,
  ReactionEvent,
  ReactionKind,
  RoomSnapshot,
  StartGameOptions
} from './types';

export type { GameAction };

export type ClientMessage =
  | { type: 'room:join'; roomCode: string; nickname: string; avatarId: AvatarId }
  | { type: 'room:rejoin'; roomCode: string; playerId: string; sessionToken: string }
  | { type: 'room:leave' }
  | { type: 'party:cheers'; targetPlayerId?: string }
  | { type: 'party:shout'; message: string }
  | { type: 'party:set_mood'; mood: MoodId | null }
  | { type: 'party:add_sip'; delta: 1 | 2 }
  | { type: 'party:react'; kind: ReactionKind }
  | { type: 'party:set_non_alcoholic'; nonAlcoholic: boolean }
  | {
      type: 'party:submit_joke';
      targetGame: InsideJokeTargetGame;
      text: string;
      todMode?: 'truth' | 'dare';
    }
  | { type: 'party:spin_picker'; reason?: string; power?: number }
  | { type: 'host:start_game'; gameId: GameId; options?: StartGameOptions }
  | { type: 'host:end_to_lobby' }
  | { type: 'host:replay_game' }
  | { type: 'host:next_turn' }
  | { type: 'host:kick'; targetPlayerId: string }
  | { type: 'host:transfer_host'; targetPlayerId: string }
  | { type: 'game:action'; action: GameAction }
  | { type: 'ping' };

export type ErrorCode =
  | 'INVALID_MESSAGE'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'UNAUTHORIZED'
  | 'NOT_YOUR_TURN'
  | 'INVALID_ACTION'
  | 'RATE_LIMITED'
  | 'SESSION_EXPIRED'
  | 'STORAGE_UNAVAILABLE'
  | 'TAB_REPLACED';

export type ServerMessage =
  | { type: 'room:welcome'; playerId: string; sessionToken: string; room: RoomSnapshot }
  | { type: 'room:state'; room: RoomSnapshot }
  | { type: 'party:cheers_burst'; cheers: CheersEvent }
  | { type: 'party:reaction_burst'; reaction: ReactionEvent }
  | { type: 'party:picker_result'; picker: PickerEvent }
  | { type: 'room:kicked'; reason: string }
  | { type: 'error'; code: ErrorCode; message: string }
  | { type: 'pong' };
