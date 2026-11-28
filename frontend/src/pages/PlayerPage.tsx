import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Crown, Shield, Wifi, WifiOff, Zap } from 'lucide-react';
import { MODIFIER_CATALOG, RoomStateSnapshot } from '@svoyak/shared';
import {
  clearPlayerSession,
  createRoomSocket,
  getPlayerSession,
  TypedClientSocket,
} from '../services/socket';
import { soundEngine } from '../utils/sound';
import { SoundToggle } from '../components/SoundToggle';
import { FinalResults } from '../components/FinalResults';

export const PlayerPage: React.FC = () => {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const socketRef = useRef<TypedClientSocket | null>(null);
  const lastSoundIdRef = useRef<string | null>(null);

  const session = getPlayerSession(code);
  const [state, setState] = useState<RoomStateSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buzzing, setBuzzing] = useState(false);

  useEffect(() => {
    if (!session) {
      navigate('/');
      return;
    }

    const socket = createRoomSocket();
    socketRef.current = socket;

    const subscribe = () => {
      socket.emit(
        'room:subscribe',
        { code: code.toUpperCase(), role: 'PLAYER', token: session.playerToken },
        (res) => {
          if (res.ok && res.data) {
            setState(res.data);
            setError(null);
          } else {
            setError(res.error || 'Не удалось подключиться к комнате');
          }
        }
      );
    };

    socket.on('connect', () => {
      setConnected(true);
      subscribe();
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextState) => {
      setState(nextState);
      if (nextState.soundCue && nextState.soundCue.id !== lastSoundIdRef.current) {
        lastSoundIdRef.current = nextState.soundCue.id;
        soundEngine.play(nextState.soundCue.effect);
      }
    });

    socket.on('room:kicked', ({ reason }) => {
      clearPlayerSession(code);
      setError(reason);
      socket.disconnect();
    });

    return () => {
      socket.disconnect();
    };
  }, [code]);

  if (!session) return null;

  const me = state?.players.find((p) => p.id === session.playerId);
  const activeQ = state?.activeQuestion;
  const activeMod = state?.activeModifier;

  // Определяем состояние большой кнопки ответа (5 состояний по ТЗ)
  type BuzzerVisualState = 'WAITING' | 'OPEN' | 'YOU_ANSWER' | 'OTHER_ANSWERS' | 'FINISHED';

  let buzzerState: BuzzerVisualState = 'WAITING';
  let otherWinnerName = '';

  if (state?.status === 'PLAYING') {
    if (activeMod) {
      if (activeMod.buzzerOpen) {
        buzzerState = 'OPEN';
      } else if (activeMod.winnerId === session.playerId) {
        buzzerState = 'YOU_ANSWER';
      } else if (activeMod.winnerId) {
        buzzerState = 'OTHER_ANSWERS';
        otherWinnerName = activeMod.winnerName || 'другой игрок';
      } else {
        buzzerState = 'FINISHED';
      }
    } else if (activeQ) {
      const alreadyTried = activeQ.attemptedPlayerIds.includes(session.playerId);
      if (activeQ.buzzWinnerId === session.playerId) {
        buzzerState = 'YOU_ANSWER';
      } else if (activeQ.buzzWinnerId) {
        buzzerState = 'OTHER_ANSWERS';
        otherWinnerName = activeQ.buzzWinnerName || 'другой игрок';
      } else if (activeQ.buzzerOpen && !alreadyTried) {
        buzzerState = 'OPEN';
      } else {
        buzzerState = 'FINISHED';
      }
    }
  }

  const handleBuzz = () => {
    if (buzzerState !== 'OPEN' || buzzing || !socketRef.current) return;
    setBuzzing(true);
    soundEngine.play('buzzPress');
    socketRef.current.emit('game:buzz', { code: code.toUpperCase() }, (res) => {
      setBuzzing(false);
      if (res.ok && res.data?.accepted) {
        soundEngine.play('buzzWin');
        if (navigator.vibrate) navigator.vibrate([80, 40, 120]);
      }
    });
  };

  const handlePickTarget = (targetPlayerId: string) => {
    socketRef.current?.emit(
      'game:selectModifierTarget',
      { code: code.toUpperCase(), targetPlayerId },
      (res) => {
        if (!res.ok && res.error) setError(res.error);
      }
    );
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="studio-panel max-w-md w-full rounded-3xl p-6 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-rose-400">Отключено</h2>
          <p className="text-indigo-100">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-2xl bg-amber-400 px-6 py-3 font-display font-bold text-slate-950"
          >
            Вернуться на главную
          </button>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center text-indigo-200">
        Подключаемся к комнате {code.toUpperCase()}...
      </div>
    );
  }

  if (state.status === 'FINISHED') {
    return (
      <div className="min-h-screen p-4 py-8">
        <FinalResults
          standings={state.standings}
          history={state.history}
          isHost={false}
          onGoHome={() => navigate('/')}
        />
      </div>
    );
  }

  const isMyTurn = state.currentTurnPlayerId === session.playerId;
  const needMyModifierTarget =
    activeMod?.awaitingTarget && activeMod.winnerId === session.playerId;

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 max-w-lg mx-auto">
      {/* Верхняя панель игрока: Имя, код комнаты, счет */}
      <header className="studio-panel rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-indigo-300 font-semibold">
            {connected ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-rose-400" />
            )}
            <span>Комната {state.code}</span>
            <span>• Тур {state.currentRound}</span>
          </div>
          <div className="font-display text-xl font-black text-white truncate flex items-center gap-2 mt-0.5">
            {me?.name ?? session.playerName}
            {isMyTurn && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                <Crown className="h-3 w-3" /> Ваш ход
              </span>
            )}
          </div>
          <div className="flex gap-1.5 mt-1">
            {me?.buffs.doubleNext && (
              <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                <Zap className="h-2.5 w-2.5" /> x2
              </span>
            )}
            {me?.buffs.shieldActive && (
              <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                <Shield className="h-2.5 w-2.5" /> Защита
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-indigo-300">Счет</div>
            <div
              className={`font-display text-3xl font-black ${
                (me?.score ?? 0) < 0 ? 'text-rose-400' : 'text-amber-300'
              }`}
            >
              {me?.score ?? 0}
            </div>
          </div>
          <SoundToggle className="px-2.5" />
        </div>
      </header>

      {/* Центральная часть: текущая информация + огромная кнопка ответа */}
      <main className="my-auto py-6 flex flex-col items-center gap-6">
        {state.status === 'SETUP' && (
          <div className="studio-panel w-full rounded-2xl p-5 text-center">
            <div className="font-display text-lg font-bold text-amber-300">
              Ожидание начала игры
            </div>
            <p className="mt-1 text-sm text-indigo-200">
              Ведущий настраивает туры. Как только игра начнется, здесь активируется кнопка ответа.
            </p>
          </div>
        )}

        {state.status === 'PAUSED' && (
          <div className="studio-panel w-full rounded-2xl p-5 text-center border-amber-400/50">
            <div className="font-display text-xl font-bold text-amber-300">Игра на паузе</div>
          </div>
        )}

        {state.status === 'ROUND_END' && (
          <div className="studio-panel w-full rounded-2xl p-5 text-center">
            <div className="font-display text-xl font-bold text-amber-300">
              Тур {state.currentRound} завершен!
            </div>
            <p className="mt-1 text-sm text-indigo-200">Ожидаем запуск следующего тура...</p>
          </div>
        )}

        {/* Текст текущего вопроса / картинка (БЕЗ правильного ответа) */}
        {activeQ && (
          <div className="studio-panel w-full rounded-2xl p-4 text-center space-y-3 animate-pop-in">
            <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <span>{activeQ.question.categoryName}</span>
              <span>•</span>
              <span>{activeQ.question.value}</span>
            </div>
            <div className="text-base sm:text-lg font-bold text-white leading-snug">
              {activeQ.question.text}
            </div>
            {activeQ.question.imageUrl && (
              <img
                src={activeQ.question.imageUrl}
                alt="Вопрос"
                className="max-h-48 mx-auto rounded-xl object-contain border border-indigo-400/30"
              />
            )}
          </div>
        )}

        {/* Информация о модификаторе */}
        {activeMod && (
          <div className="studio-panel w-full rounded-2xl p-4 text-center border-fuchsia-400/60 space-y-2 animate-pop-in">
            <div className="text-3xl">{MODIFIER_CATALOG[activeMod.modifierType].icon}</div>
            <div className="font-display text-xl font-black text-fuchsia-200">
              {MODIFIER_CATALOG[activeMod.modifierType].name}
            </div>
            <p className="text-xs text-indigo-200">
              {MODIFIER_CATALOG[activeMod.modifierType].description}
            </p>
            {activeMod.summary && (
              <div className="rounded-xl bg-emerald-500/20 p-2.5 text-sm font-semibold text-emerald-200">
                {activeMod.summary}
              </div>
            )}
          </div>
        )}

        {/* Выбор цели модификатора игроком */}
        {needMyModifierTarget && (
          <div className="studio-panel w-full rounded-2xl p-4 border-2 border-amber-400 space-y-3 animate-pop-in">
            <div className="font-display text-base font-bold text-amber-300 text-center">
              Выберите игрока для применения модификатора:
            </div>
            <div className="grid grid-cols-1 gap-2">
              {state.players
                .filter((p) => p.id !== session.playerId)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePickTarget(p.id)}
                    className="rounded-xl border border-indigo-400/40 bg-slate-900/90 px-4 py-3 flex items-center justify-between hover:border-amber-400 active:scale-95 transition"
                  >
                    <span className="font-bold text-white">{p.name}</span>
                    <span className="font-display font-bold text-amber-300">{p.score}</span>
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* ГЛАВНАЯ КНОПКА ОТВЕТА */}
        {!needMyModifierTarget && (
          <button
            type="button"
            disabled={buzzerState !== 'OPEN'}
            onClick={handleBuzz}
            className={`w-64 h-64 sm:w-72 sm:h-72 rounded-full font-display font-black text-center flex flex-col items-center justify-center p-6 select-none transition-all duration-150 border-8 shadow-2xl ${
              buzzerState === 'OPEN'
                ? 'bg-gradient-to-b from-emerald-400 via-emerald-500 to-teal-700 border-amber-300 text-slate-950 scale-100 active:scale-95 shadow-[0_0_65px_rgba(16,185,129,0.65)] animate-pulse cursor-pointer'
                : buzzerState === 'YOU_ANSWER'
                ? 'bg-gradient-to-b from-amber-300 via-yellow-400 to-amber-600 border-white text-slate-950 scale-105 shadow-[0_0_80px_rgba(250,204,21,0.85)] animate-flash-win'
                : buzzerState === 'OTHER_ANSWERS'
                ? 'bg-gradient-to-b from-rose-700 to-rose-950 border-rose-400/50 text-rose-100 opacity-90 cursor-not-allowed'
                : 'bg-gradient-to-b from-slate-800 to-slate-950 border-slate-700/70 text-slate-400 cursor-not-allowed'
            }`}
          >
            {buzzerState === 'OPEN' && (
              <>
                <span className="text-3xl sm:text-4xl tracking-tight">ОТВЕТИТЬ!</span>
                <span className="mt-2 font-sans text-xs font-bold uppercase tracking-widest opacity-80">
                  Жми быстрее всех
                </span>
              </>
            )}
            {buzzerState === 'YOU_ANSWER' && (
              <>
                <span className="text-3xl sm:text-4xl">ВЫ ОТВЕЧАЕТЕ!</span>
                <span className="mt-2 font-sans text-xs font-bold uppercase tracking-widest">
                  Дайте ответ ведущему
                </span>
              </>
            )}
            {buzzerState === 'OTHER_ANSWERS' && (
              <>
                <span className="text-2xl">ИГРОК УЖЕ ОТВЕЧАЕТ</span>
                <span className="mt-2 font-sans text-sm font-semibold text-amber-300">
                  {otherWinnerName}
                </span>
              </>
            )}
            {buzzerState === 'WAITING' && (
              <>
                <span className="text-xl text-slate-300">ОЖИДАНИЕ ВОПРОСА</span>
                <span className="mt-2 font-sans text-xs text-slate-400">
                  Кнопка активируется автоматически
                </span>
              </>
            )}
            {buzzerState === 'FINISHED' && (
              <>
                <span className="text-xl text-slate-300">ВОПРОС ЗАВЕРШЕН</span>
                <span className="mt-2 font-sans text-xs text-slate-400">
                  Ожидание следующего вопроса
                </span>
              </>
            )}
          </button>
        )}
      </main>

      <footer className="text-center text-xs text-indigo-300/70 pb-2">
        {state.currentTurnPlayerId && (
          <span>
            Сейчас выбирает вопрос:{' '}
            <strong className="text-amber-300">
              {state.players.find((p) => p.id === state.currentTurnPlayerId)?.name ?? '—'}
            </strong>
          </span>
        )}
      </footer>
    </div>
  );
};
