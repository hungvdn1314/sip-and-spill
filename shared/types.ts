export type GameId =
  | 'kings_cup'
  | 'truth_or_dare'
  | 'most_likely'
  | 'never_have_i_ever'
  | 'undercover_spy'
  | 'deep_talk';
export type DeepTalkTopic =
  | 'all'
  | 'year_review'
  | 'friendship'
  | 'love'
  | 'self'
  | 'future';
export type RoomPhase = 'lobby' | 'playing' | 'summary';
export type AvatarId = 'crown' | 'flame' | 'sparkles' | 'music' | 'beer' | 'dice' | 'star' | 'zap';
export type MoodId = 'hyped' | 'hungry' | 'chill' | 'all_in';

export interface StartGameOptions {
  intensity?: 'chill' | 'spicy';
  spyCount?: 1 | 2 | 3;
  topic?: DeepTalkTopic;
}

export type CardSuit = 'S' | 'H' | 'D' | 'C';
export type CardRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
export type CustomRuleKind = 'forbidden_word' | 'house_rule';

export interface PlayingCard {
  id: string; // e.g. "K-S"
  rank: CardRank;
  suit: CardSuit;
  ruleTitle: string;
  ruleDescription: string;
  drawnByPlayerId: string;
  drawnByNickname: string;
}

export interface CustomRule {
  id: string;
  text: string;
  authorNickname: string;
  authorPlayerId?: string;
  kind?: CustomRuleKind;
}

export interface Player {
  id: string;
  nickname: string;
  avatarId: AvatarId;
  isHost: boolean;
  connected: boolean;
  joinedAt: number;
  sips: number;
  mood: MoodId | null;
}

export interface FeedItem {
  id: string;
  type: 'system' | 'game' | 'cheers' | 'shout' | 'sip';
  playerId?: string;
  playerNickname?: string;
  message: string;
  createdAt: number;
}

export interface CheersEvent {
  id: string;
  fromPlayerId: string;
  fromNickname: string;
  targetPlayerId?: string;
  targetNickname?: string;
  label: string;
  createdAt: number;
}

export interface KingsCupState {
  gameId: 'kings_cup';
  round: number;
  turnPlayerId: string;
  deckRemaining: number;
  drawnCount: number;
  currentCard: PlayingCard | null;
  kingsCupCount: number; // 0..4
  customRules: CustomRule[];
  buddyPair: [string, string] | null;
  requiresTargetPick: boolean;
  requiresRuleInput: boolean;
  reflexRound: {
    stage: 'ready' | 'arming' | 'go' | 'done';
    beat: 3 | 2 | 1 | null;
    active: boolean;
    tappedOrder: Array<{ playerId: string; nickname: string; at: number }>;
    loserId: string | null;
  } | null;
  awaitingResolution: boolean;
  gameOverReason: 'deck_empty' | null;
  fourthKingTriggered?: boolean;
  lastResolutionNote?: string | null;
}

export interface TruthOrDarePrompt {
  id: string;
  type: 'truth' | 'dare';
  intensity: 'chill' | 'spicy';
  text: string;
  penaltySips: number;
  isCustom?: boolean;
}

export interface TruthOrDareState {
  gameId: 'truth_or_dare';
  round: number;
  turnPlayerId: string;
  intensity: 'chill' | 'spicy';
  chosenMode: 'truth' | 'dare' | null;
  currentPrompt: TruthOrDarePrompt | null;
  lastOutcome: 'completed' | 'drank_penalty' | null;
}

export interface MostLikelyState {
  gameId: 'most_likely';
  round: number;
  turnPlayerId: string;
  currentPrompt: {
    id: string;
    text: string;
    isCustom: boolean;
  };
  votedPlayerIds: string[];
  revealedVotes: Record<string, string> | null; // null until revealed
  revealed: boolean;
  winnerIds: string[];
}

export interface NeverHaveIEverState {
  gameId: 'never_have_i_ever';
  round: number;
  turnPlayerId: string;
  currentPrompt: {
    id: string;
    text: string;
    isCustom?: boolean;
  };
  responsesByPlayerId: Record<string, 'drank' | 'safe'>;
}

export interface UndercoverEliminatedPlayer {
  playerId: string;
  nickname: string;
  role: 'civilian' | 'spy';
}

export interface UndercoverSpyState {
  gameId: 'undercover_spy';
  round: number;
  turnPlayerId: string;
  stage: 'describe' | 'voting' | 'reveal' | 'finished';
  spyCount: number;
  category: string;
  alivePlayerIds: string[];
  eliminatedPlayers: UndercoverEliminatedPlayer[];
  speakOrder: string[];
  votedPlayerIds: string[];
  revealedVotes: Record<string, string> | null;
  lastEliminated: UndercoverEliminatedPlayer | null;
  lastRoundTied: boolean;
  winnerFaction: 'civilians' | 'spies' | null;
  mySecret: {
    word: string;
    role?: 'civilian' | 'spy';
  } | null;
  revealedSummary: {
    civilianWord: string;
    spyWord: string;
    spyPlayerIds: string[];
  } | null;
}

export interface DeepTalkPrompt {
  id: string;
  topic: Exclude<DeepTalkTopic, 'all'>;
  text: string;
}

export interface DeepTalkState {
  gameId: 'deep_talk';
  round: number;
  turnPlayerId: string;
  topic: DeepTalkTopic;
  currentPrompt: DeepTalkPrompt;
  remainingInTopic: number;
  totalInTopic: number;
}

export type GameState =
  | KingsCupState
  | TruthOrDareState
  | MostLikelyState
  | NeverHaveIEverState
  | UndercoverSpyState
  | DeepTalkState;

export type GameAction =
  | { gameId: 'kings_cup'; type: 'draw_card' }
  | { gameId: 'kings_cup'; type: 'pick_target'; targetPlayerId: string }
  | { gameId: 'kings_cup'; type: 'add_rule'; ruleText: string }
  | { gameId: 'kings_cup'; type: 'remove_rule'; ruleId: string }
  | { gameId: 'kings_cup'; type: 'start_reflex' }
  | { gameId: 'kings_cup'; type: 'tap_reflex' }
  | { gameId: 'kings_cup'; type: 'resolve_turn' }
  | { gameId: 'kings_cup'; type: 'reshuffle_deck' }
  | { gameId: 'truth_or_dare'; type: 'set_intensity'; intensity: 'chill' | 'spicy' }
  | { gameId: 'truth_or_dare'; type: 'choose_mode'; mode: 'truth' | 'dare' | 'random' }
  | { gameId: 'truth_or_dare'; type: 'reroll_prompt' }
  | { gameId: 'truth_or_dare'; type: 'set_custom_prompt'; text: string }
  | { gameId: 'truth_or_dare'; type: 'resolve'; outcome: 'completed' | 'drank_penalty' }
  | { gameId: 'most_likely'; type: 'cast_vote'; targetPlayerId: string }
  | { gameId: 'most_likely'; type: 'set_custom_prompt'; text: string }
  | { gameId: 'most_likely'; type: 'reveal_votes' }
  | { gameId: 'most_likely'; type: 'next_prompt' }
  | { gameId: 'never_have_i_ever'; type: 'respond'; choice: 'drank' | 'safe' }
  | { gameId: 'never_have_i_ever'; type: 'set_custom_prompt'; text: string }
  | { gameId: 'never_have_i_ever'; type: 'next_prompt' }
  | { gameId: 'undercover_spy'; type: 'open_voting' }
  | { gameId: 'undercover_spy'; type: 'cast_vote'; targetPlayerId: string }
  | { gameId: 'undercover_spy'; type: 'reveal_votes' }
  | { gameId: 'undercover_spy'; type: 'next_round' }
  | { gameId: 'undercover_spy'; type: 'new_match' }
  | { gameId: 'deep_talk'; type: 'set_topic'; topic: DeepTalkTopic }
  | { gameId: 'deep_talk'; type: 'change_card' }
  | { gameId: 'deep_talk'; type: 'next_card' };

export interface RoomSnapshot {
  code: string;
  createdAt: number;
  phase: RoomPhase;
  players: Player[];
  activeGameId: GameId | null;
  gameState: GameState | null;
  feed: FeedItem[]; // max 80 latest
  stateVersion: number;
}

export interface GameStageProps {
  room: RoomSnapshot;
  me: Player;
  isHost: boolean;
  onGameAction: (action: GameAction) => void;
  onNextTurn: () => void;
  onReplayGame: () => void;
  onEndToLobby: () => void;
  onSwitchGame: (gameId: GameId) => void;
}
