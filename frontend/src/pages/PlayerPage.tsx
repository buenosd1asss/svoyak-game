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
import { GameBoard } from '../components/GameBoard';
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
  const [toast, setToast] = useState<string | null>(null);
  const lastBuzzAtRef = useRef<number>(0);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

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

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (!socket.connected) {
          socket.connect();
        } else {
          subscribe();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      socket.disconnect();
    };
  }, [code]);

  if (!session) return null;

  const me = state?.players.find((p) => p.id === session.playerId);
  const activeQ = state?.activeQuestion;
  const activeMod = state?.activeModifier;

  // 5 состояний кнопки ответа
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

  const handleBuzz = (e?: React.SyntheticEvent) => {
    if (e) e.preventDefault();
    if (buzzerState !== 'OPEN' || !socketRef.current) return;
    const now = Date.now();
    if (now - lastBuzzAtRef.current < 250) return;
    lastBuzzAtRef.current = now;

    if (!socketRef.current.connected) {
      socketRef.current.connect();
    }

    soundEngine.play('buzzPress');
    if (navigator.vibrate) navigator.vibrate(40);

    socketRef.current.emit('game:buzz', { code: code.toUpperCase() }, (res) => {
      if (res.ok && res.data?.accepted) {
        soundEngine.play('buzzWin');
        if (navigator.vibrate) navigator.vibrate([80, 40, 120]);
      } else if (res.error && !res.data?.winnerName) {
        showToast(res.error);
      }
    });
  };

  const handlePickTarget = (targetPlayerId: string) => {
    socketRef.current?.emit(
      'game:selectModifierTarget',
      { code: code.toUpperCase(), targetPlayerId },
      (res) => {
        if (!res.ok && res.error) showToast(res.error);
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
      <div className="min-h-screen flex items-center justify-center text-indigo-200 px-4 text-center">
        Подключаемся к комнате {code.toUpperCase()}...
      </div>
    );
  }

  if (state.status === 'FINISHED') {
    return (
      <div className="min-h-screen p-3 sm:p-4 py-6">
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
  const currentTurnPlayer = state.players.find((p) => p.id === state.currentTurnPlayerId);
  const showingBoard =
    (state.status === 'PLAYING' || state.status === 'PAUSED') && !activeQ && !activeMod;

  return (
    <div className="min-h-screen flex flex-col max-w-3xl mx-auto px-3 pt-3 pb-28 sm:pb-8 gap-3">
      {/* Всплывающее уведомление */}
      {toast && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 rounded-xl border border-amber-400/60 bg-slate-950/95 px-4 py-2 text-xs sm:text-sm font-semibold text-amber-200 shadow-2xl animate-pop-in">
          {toast}
        </div>
      )}

      {/* Компактная верхняя шапка игрока */}
      <header className="studio-panel rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] text-indigo-300 font-semibold">
            {connected ? (
              <Wifi className="h-3 w-3 text-emerald-400 shrink-0" />
            ) : (
              <WifiOff className="h-3 w-3 text-rose-400 shrink-0" />
            )}
            <span className="tracking-wider">{state.code}</span>
            <span>•</span>
            <span>Тур {state.currentRound}/3</span>
          </div>

          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className="font-display text-base sm:text-lg font-black text-white truncate max-w-[160px] sm:max-w-xs">
              {me?.name ?? session.playerName}
            </span>
            {isMyTurn && state.status === 'PLAYING' && (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400/20 border border-amber-400/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                <Crown className="h-2.5 w-2.5" /> Ваш ход
              </span>
            )}
            {me?.buffs.doubleNext && (
              <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                <Zap className="h-2.5 w-2.5" /> x2
              </span>
            )}
            {me?.buffs.shieldActive && (
              <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                <Shield className="h-2.5 w-2.5" /> Щит
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="text-right leading-none">
            <div className="text-[10px] uppercase tracking-wider text-indigo-300">Счет</div>
            <div
              className={`font-display text-2xl sm:text-3xl font-black mt-0.5 ${
                (me?.score ?? 0) < 0 ? 'text-rose-400' : 'text-amber-300'
              }`}
            >
              {me?.score ?? 0}
            </div>
          </div>
          <SoundToggle className="px-2 py-2" />
        </div>
      </header>

      {/* Компактная полоса счета всех игроков */}
      {state.players.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {state.players.map((p) => {
            const isMe = p.id === session.playerId;
            const isTurn = p.id === state.currentTurnPlayerId;
            const isAnswering =
              p.id === activeQ?.buzzWinnerId || p.id === activeMod?.winnerId;
            return (
              <div
                key={p.id}
                className={`shrink-0 rounded-xl border px-2.5 py-1.5 flex items-center gap-2 text-xs transition ${
                  isAnswering
                    ? 'border-amber-400 bg-amber-500/25 text-white'
                    : isTurn
                    ? 'border-indigo-400 bg-indigo-900/60 text-white'
                    : isMe
                    ? 'border-indigo-400/40 bg-slate-900/80 text-indigo-100'
                    : 'border-indigo-500/20 bg-slate-950/60 text-indigo-200'
                }`}
              >
                <span className="font-semibold truncate max-w-[90px] flex items-center gap-1">
                  {isTurn && <Crown className="h-3 w-3 text-amber-300 shrink-0" />}
                  {p.name}
                </span>
                <span
                  className={`font-display font-black ${
                    p.score < 0 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {p.score}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Основной контент */}
      <main className="flex-1 flex flex-col gap-3">
        {state.status === 'SETUP' && (
          <div className="studio-panel rounded-2xl p-6 text-center my-auto space-y-2">
            <div className="font-display text-xl font-extrabold text-amber-300">
              Ожидание начала игры
            </div>
            <p className="text-sm text-indigo-200">
              Ведущий настраивает категории и туры. Как только игра начнётся, здесь появится игровое поле и кнопка ответа.
            </p>
          </div>
        )}

        {state.status === 'ROUND_END' && (
          <div className="studio-panel rounded-2xl p-6 text-center my-auto space-y-2 border-amber-400/40">
            <div className="font-display text-2xl font-black gold-text">
              Тур {state.currentRound} завершён!
            </div>
            <p className="text-sm text-indigo-200">
              Ожидаем запуск следующего тура ведущим...
            </p>
          </div>
        )}

        {/* ИГРОВОЕ ПОЛЕ ДЛЯ ИГРОКОВ (ТОЛЬКО ПРОСМОТР) */}
        {showingBoard && (
          <div className="studio-panel rounded-2xl p-3 sm:p-4 space-y-2.5 relative">
            {state.status === 'PAUSED' && (
              <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-slate-950/75 backdrop-blur-sm">
                <span className="font-display text-3xl font-black text-amber-300 tracking-widest">
                  ПАУЗА
                </span>
              </div>
            )}

            <div
              className={`rounded-xl px-3 py-2 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 ${
                isMyTurn
                  ? 'bg-amber-400/20 border border-amber-400/60 text-amber-200'
                  : 'bg-slate-950/60 border border-indigo-500/20 text-indigo-200'
              }`}
            >
              {isMyTurn ? (
                <span>👑 Ваш ход! Назовите категорию и номинал ведущему</span>
              ) : (
                <span>
                  Сейчас выбирает:{' '}
                  <strong className="text-amber-300">{currentTurnPlayer?.name ?? 'ведущий'}</strong>
                </span>
              )}
            </div>

            <GameBoard
              categories={state.boardCategories}
              values={state.boardValues}
              cells={state.board}
              interactive={false}
              isHost={false}
              compact={true}
            />
          </div>
        )}

        {/* ОТКРЫТЫЙ ВОПРОС НА ЭКРАНЕ ИГРОКА */}
        {activeQ && (
          <div className="studio-panel rounded-3xl p-4 sm:p-6 border-2 border-amber-400/50 space-y-4 animate-pop-in">
            <div className="flex items-center justify-between gap-2 border-b border-indigo-400/20 pb-2.5">
              <span className="rounded-lg bg-indigo-600/40 border border-indigo-400/40 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-indigo-100">
                {activeQ.question.categoryName}
              </span>
              <span className="font-display text-2xl font-black gold-text">
                {activeQ.question.value}
              </span>
            </div>

            <h2 className="font-display text-lg sm:text-2xl font-extrabold leading-snug text-white text-center">
              {activeQ.question.text}
            </h2>

            {activeQ.question.imageUrl && (
              <div className="flex justify-center">
                <img
                  src={activeQ.question.imageUrl}
                  alt="Иллюстрация к вопросу"
                  className="max-h-56 sm:max-h-72 w-auto rounded-2xl border border-indigo-400/35 object-contain bg-slate-950/60"
                />
              </div>
            )}

            {/* Правильный ответ показывается ТОЛЬКО если ведущий нажал «Показать ответ на ТВ» */}
            {activeQ.answerRevealed && activeQ.answer && (
              <div className="rounded-2xl border border-emerald-400/50 bg-emerald-950/50 p-3.5 text-center animate-pop-in">
                <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                  Правильный ответ
                </div>
                <div className="mt-0.5 font-display text-lg sm:text-xl font-black text-emerald-100">
                  {activeQ.answer}
                </div>
                {activeQ.explanation && (
                  <p className="mt-1 text-xs text-emerald-200/80">{activeQ.explanation}</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ОТКРЫТЫЙ МОДИФИКАТОР (СЕКРЕТНЫЙ ДО НАЖАТИЯ) */}
        {activeMod && (
          <div className="studio-panel rounded-3xl p-5 text-center border-2 border-fuchsia-400/60 space-y-2.5 animate-pop-in">
            {activeMod.modifierType ? (
              <>
                <div className="text-4xl">{MODIFIER_CATALOG[activeMod.modifierType].icon}</div>
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-fuchsia-300">
                  Модификатор раскрыт!
                </div>
                <div className="font-display text-2xl font-black text-white">
                  {MODIFIER_CATALOG[activeMod.modifierType].name}
                </div>
                <p className="text-sm text-indigo-200">
                  {MODIFIER_CATALOG[activeMod.modifierType].description}
                </p>
              </>
            ) : (
              <>
                <div className="text-5xl animate-pulse">🎁</div>
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-fuchsia-300">
                  Кот в мешке
                </div>
                <div className="font-display text-2xl font-black gold-text">
                  Секретный модификатор!
                </div>
                <p className="text-sm text-indigo-200">
                  Жмите кнопку, чтобы забрать сюрприз! Что внутри — узнаете только после нажатия.
                </p>
              </>
            )}
            {activeMod.summary && (
              <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 p-3 text-sm font-semibold text-emerald-200">
                {activeMod.summary}
              </div>
            )}
          </div>
        )}

        {/* Выбор цели модификатора игроком */}
        {needMyModifierTarget && (
          <div className="studio-panel rounded-2xl p-4 border-2 border-amber-400 space-y-3 animate-pop-in">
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

        {/* КРУПНАЯ КНОПКА ОТВЕТА В ЦЕНТРЕ (когда открыт вопрос или модификатор) */}
        {(activeQ || activeMod) && !needMyModifierTarget && (
          <div className="flex justify-center pt-1 pb-2">
            <button
              type="button"
              disabled={buzzerState !== 'OPEN'}
              onPointerDown={handleBuzz}
              onClick={handleBuzz}
              style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}
              className={`w-60 h-60 sm:w-64 sm:h-64 rounded-full font-display font-black text-center flex flex-col items-center justify-center p-5 select-none touch-manipulation transition-transform duration-75 border-8 shadow-2xl ${
                buzzerState === 'OPEN'
                  ? 'bg-gradient-to-b from-emerald-400 via-emerald-500 to-teal-700 border-amber-300 text-slate-950 active:scale-95 shadow-[0_0_60px_rgba(16,185,129,0.65)] animate-pulse cursor-pointer'
                  : buzzerState === 'YOU_ANSWER'
                  ? 'bg-gradient-to-b from-amber-300 via-yellow-400 to-amber-600 border-white text-slate-950 scale-105 shadow-[0_0_75px_rgba(250,204,21,0.85)] animate-flash-win'
                  : buzzerState === 'OTHER_ANSWERS'
                  ? 'bg-gradient-to-b from-rose-700 to-rose-950 border-rose-400/50 text-rose-100 opacity-90 cursor-not-allowed'
                  : 'bg-gradient-to-b from-slate-800 to-slate-950 border-slate-700/70 text-slate-400 cursor-not-allowed'
              }`}
            >
              {buzzerState === 'OPEN' && (
                <>
                  <span className="text-3xl tracking-tight">ОТВЕТИТЬ!</span>
                  <span className="mt-1.5 font-sans text-xs font-bold uppercase tracking-widest opacity-80">
                    Жми быстрее всех
                  </span>
                </>
              )}
              {buzzerState === 'YOU_ANSWER' && (
                <>
                  <span className="text-2xl sm:text-3xl">ВЫ ОТВЕЧАЕТЕ!</span>
                  <span className="mt-1.5 font-sans text-xs font-bold uppercase tracking-widest">
                    Назовите ответ ведущему
                  </span>
                </>
              )}
              {buzzerState === 'OTHER_ANSWERS' && (
                <>
                  <span className="text-xl">ИГРОК УЖЕ ОТВЕЧАЕТ</span>
                  <span className="mt-1.5 font-sans text-sm font-semibold text-amber-300">
                    {otherWinnerName}
                  </span>
                </>
              )}
              {buzzerState === 'WAITING' && (
                <>
                  <span className="text-lg text-slate-300">ОЖИДАНИЕ ВОПРОСА</span>
                  <span className="mt-1 font-sans text-[11px] text-slate-400">
                    Кнопка включится сама
                  </span>
                </>
              )}
              {buzzerState === 'FINISHED' && (
                <>
                  <span className="text-lg text-slate-300">ВОПРОС ЗАВЕРШЕН</span>
                  <span className="mt-1 font-sans text-[11px] text-slate-400">
                    Ждём следующий вопрос
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </main>

      {/* Закрепленная внизу панель кнопки под большим пальцем (когда открыто игровое поле) */}
      {showingBoard && (
        <div className="fixed bottom-0 inset-x-0 z-30 p-3 bg-gradient-to-t from-[#06091f] via-[#06091f]/95 to-transparent">
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              disabled={true}
              className="w-full rounded-2xl border-2 border-slate-700/80 bg-slate-900/90 py-3.5 font-display text-sm font-extrabold uppercase tracking-wider text-slate-400 cursor-not-allowed"
            >
              Ожидание открытия вопроса...
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
