import { Home } from 'lucide-react';
import type { GameStageProps } from '../../../shared/types';
import { DeepTalkView } from './games/DeepTalkView';
import { GameSummaryView } from './games/GameSummaryView';
import { KingsCupView } from './games/KingsCupView';
import { MostLikelyView } from './games/MostLikelyView';
import { NeverHaveIEverView } from './games/NeverHaveIEverView';
import { TruthOrDareView } from './games/TruthOrDareView';
import { UndercoverSpyView } from './games/UndercoverSpyView';

export function GameStage({
  room,
  me,
  isHost,
  onGameAction,
  onNextTurn,
  onReplayGame,
  onEndToLobby,
  onSwitchGame
}: GameStageProps) {
  if (room.phase === 'summary') {
    return (
      <div data-testid="game-stage" style={{ width: '100%', minWidth: 0 }}>
        <GameSummaryView
          room={room}
          me={me}
          isHost={isHost}
          onReplayGame={onReplayGame}
          onEndToLobby={onEndToLobby}
          onSwitchGame={onSwitchGame}
        />
      </div>
    );
  }

  const gameState = room.gameState;

  if (!gameState) {
    return (
      <div
        data-testid="game-stage"
        className="card stack-md"
        style={{ width: '100%', minWidth: 0, textAlign: 'center' }}
      >
        <p className="text-secondary" style={{ fontSize: 14 }}>
          Đang chuẩn bị bàn chơi...
        </p>
        {isHost && (
          <button
            type="button"
            className="btn btn-secondary btn-block"
            style={{ minHeight: 48, minWidth: 44, width: '100%' }}
            onClick={onEndToLobby}
          >
            <Home size={18} aria-hidden="true" />
            <span>Về Sảnh Chờ</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div data-testid="game-stage" style={{ width: '100%', minWidth: 0 }}>
      {gameState.gameId === 'kings_cup' && (
        <KingsCupView
          state={gameState}
          room={room}
          me={me}
          isHost={isHost}
          onGameAction={onGameAction}
          onNextTurn={onNextTurn}
        />
      )}

      {gameState.gameId === 'truth_or_dare' && (
        <TruthOrDareView
          state={gameState}
          room={room}
          me={me}
          isHost={isHost}
          onGameAction={onGameAction}
          onNextTurn={onNextTurn}
        />
      )}

      {gameState.gameId === 'most_likely' && (
        <MostLikelyView
          state={gameState}
          room={room}
          me={me}
          isHost={isHost}
          onGameAction={onGameAction}
          onNextTurn={onNextTurn}
        />
      )}

      {gameState.gameId === 'never_have_i_ever' && (
        <NeverHaveIEverView
          state={gameState}
          room={room}
          me={me}
          isHost={isHost}
          onGameAction={onGameAction}
          onNextTurn={onNextTurn}
        />
      )}

      {gameState.gameId === 'undercover_spy' && (
        <UndercoverSpyView
          state={gameState}
          room={room}
          me={me}
          isHost={isHost}
          onGameAction={onGameAction}
        />
      )}

      {gameState.gameId === 'deep_talk' && (
        <DeepTalkView
          state={gameState}
          room={room}
          me={me}
          isHost={isHost}
          onGameAction={onGameAction}
          onNextTurn={onNextTurn}
        />
      )}
    </div>
  );
}
