import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Crown, Maximize2, Minimize2, Shield, Zap } from 'lucide-react';
import { RoomStateSnapshot } from '@svoyak/shared';
import { createRoomSocket } from '../services/socket';
import { soundEngine } from '../utils/sound';
import { SoundToggle } from '../components/SoundToggle';
import { GameBoard } from '../components/GameBoard';
import { QuestionModal } from '../components/QuestionModal';
import { ModifierModal } from '../components/ModifierModal';
import { FinalResults } from '../components/FinalResults';

export const TvPage: React.FC = () => {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const lastSoundIdRef = useRef<string | null>(null);
  const [state, setState] = useState<RoomStateSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const socket = createRoomSocket();

    const subscribe = () => {
      socket.emit('room:subscribe', { code: code.toUpperCase(), role: 'TV' }, (res) => {
        if (res.ok && res.data) {
          setState(res.data);
          setError(null);
        } else {
          setError(res.error || 'Комната не найдена');
        }
      });
    };

    socket.on('connect', subscribe);
    socket.on('room:state', (nextState) => {
      setState(nextState);
      if (nextState.soundCue && nextState.soundCue.id !== lastSoundIdRef.current) {
        lastSoundIdRef.current = nextState.soundCue.id;
        soundEngine.play(nextState.soundCue.effect);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [code]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="studio-panel max-w-md w-full rounded-3xl p-8 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-rose-400">{error}</h2>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-2xl bg-amber-400 px-6 py-3 font-display font-bold text-slate-950"
          >
            На главную
          </button>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center font-display text-2xl text-indigo-200">
        Подключение экрана трансляции {code.toUpperCase()}...
      </div>
    );
  }

  const currentTurnPlayer = state.players.find((p) => p.id === state.currentTurnPlayerId);

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6 gap-5">
      {/* Шапка ТВ-экрана */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="font-display text-3xl sm:text-4xl font-black gold-text">СВОЯК</span>
          <span className="rounded-2xl border border-amber-400/50 bg-amber-500/15 px-4 py-1.5 font-display text-xl font-black tracking-widest text-amber-300">
            {state.code}
          </span>
          <span className="rounded-2xl bg-indigo-600/35 border border-indigo-400/40 px-4 py-1.5 font-display text-sm font-bold uppercase text-indigo-100">
            Тур {state.currentRound} / 3
          </span>
        </div>

        <div className="flex items-center gap-3">
          {currentTurnPlayer && state.status === 'PLAYING' && (
            <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-sm font-bold text-emerald-200">
              <Crown className="h-4 w-4 text-amber-300" />
              Выбирает: {currentTurnPlayer.name}
            </div>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-xl border border-indigo-400/30 bg-slate-900/70 p-2.5 text-indigo-100 hover:border-amber-400"
          >
            {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </button>
          <SoundToggle />
        </div>
      </header>

      {/* Центральный экран */}
      <main className="flex-1 flex items-center justify-center">
        {state.status === 'SETUP' && (
          <div className="studio-panel max-w-3xl w-full rounded-3xl p-10 text-center space-y-6 animate-pop-in border-2 border-amber-400/40">
            <div className="text-sm font-bold uppercase tracking-[0.3em] text-indigo-300">
              Подключайтесь со своих смартфонов
            </div>
            <div className="font-display text-7xl sm:text-8xl font-black tracking-[0.2em] gold-text">
              {state.code}
            </div>
            <p className="text-lg text-indigo-200">
              Игроков в комнате: <strong className="text-amber-300">{state.players.length}</strong>
            </p>
          </div>
        )}

        {(state.status === 'PLAYING' || state.status === 'PAUSED') && (
          <div className="w-full studio-panel rounded-3xl p-5 sm:p-7 relative">
            {state.status === 'PAUSED' && (
              <div className="absolute inset-0 z-20 flex items-center justify-center rounded-3xl bg-slate-950/75 backdrop-blur-sm">
                <div className="font-display text-5xl font-black text-amber-300 tracking-widest">
                  ПАУЗА
                </div>
              </div>
            )}
            <GameBoard
              categories={state.boardCategories}
              values={state.boardValues}
              cells={state.board}
              interactive={false}
              isHost={false}
              isTv={true}
            />
          </div>
        )}

        {state.status === 'ROUND_END' && (
          <div className="studio-panel max-w-2xl w-full rounded-3xl p-12 text-center space-y-4 border-2 border-amber-400/60 animate-pop-in">
            <div className="text-sm font-bold uppercase tracking-[0.3em] text-amber-300">
              Итоги раунда
            </div>
            <h2 className="font-display text-5xl sm:text-6xl font-black gold-text">
              Тур {state.currentRound} завершен!
            </h2>
            <p className="text-xl text-indigo-200">Приготовьтесь к следующему туру...</p>
          </div>
        )}

        {state.status === 'FINISHED' && (
          <div className="w-full">
            <FinalResults
              standings={state.standings}
              history={state.history}
              isHost={false}
              onGoHome={() => navigate('/')}
            />
          </div>
        )}
      </main>

      {/* Нижняя лента табло игроков */}
      {state.status !== 'FINISHED' && state.players.length > 0 && (
        <footer className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {state.players.map((p) => {
            const isTurn = p.id === state.currentTurnPlayerId;
            const isWinner =
              p.id === state.activeQuestion?.buzzWinnerId || p.id === state.activeModifier?.winnerId;
            return (
              <div
                key={p.id}
                className={`rounded-2xl border-2 px-4 py-3 flex flex-col justify-between transition ${
                  isWinner
                    ? 'border-amber-400 bg-amber-500/25 shadow-[0_0_25px_rgba(250,204,21,0.4)]'
                    : isTurn
                    ? 'border-indigo-400 bg-indigo-900/50'
                    : 'border-indigo-500/25 bg-slate-950/75'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display font-bold text-base text-white truncate">
                    {p.name}
                  </span>
                  <div className="flex gap-1">
                    {p.buffs.doubleNext && <Zap className="h-4 w-4 text-amber-400" />}
                    {p.buffs.shieldActive && <Shield className="h-4 w-4 text-sky-400" />}
                  </div>
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span
                    className={`font-display text-2xl sm:text-3xl font-black ${
                      p.score < 0 ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {p.score}
                  </span>
                  {p.lastDelta !== null && p.lastDelta !== 0 && (
                    <span
                      className={`text-xs font-bold ${
                        p.lastDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {p.lastDelta > 0 ? `+${p.lastDelta}` : p.lastDelta}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </footer>
      )}

      {/* Read-only оверлеи вопроса и модификатора */}
      {state.activeQuestion && (
        <QuestionModal
          activeQuestion={state.activeQuestion}
          players={state.players}
          isHost={false}
          reopenBuzzerDefault={false}
        />
      )}

      {state.activeModifier && (
        <ModifierModal
          activeModifier={state.activeModifier}
          players={state.players}
          isHost={false}
        />
      )}
    </div>
  );
};
