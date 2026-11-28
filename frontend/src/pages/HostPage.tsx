import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Flag,
  History,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Play,
  Undo2,
  Users,
} from 'lucide-react';
import { CategoryDTO, ModifierType, RoomSettings, RoomStateSnapshot } from '@svoyak/shared';
import { api } from '../services/api';
import { createRoomSocket, getHostToken, TypedClientSocket } from '../services/socket';
import { soundEngine } from '../utils/sound';
import { SoundToggle } from '../components/SoundToggle';
import { GameBoard } from '../components/GameBoard';
import { PlayerPanel } from '../components/PlayerPanel';
import { QuestionModal } from '../components/QuestionModal';
import { ModifierModal } from '../components/ModifierModal';
import { HistoryDrawer } from '../components/HistoryDrawer';
import { RoundSetup } from '../components/RoundSetup';
import { FinalResults } from '../components/FinalResults';

export const HostPage: React.FC = () => {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const socketRef = useRef<TypedClientSocket | null>(null);
  const lastSoundIdRef = useRef<string | null>(null);

  const hostToken = getHostToken(code);
  const [state, setState] = useState<RoomStateSnapshot | null>(null);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3500);
  };

  useEffect(() => {
    api
      .listCategories(false)
      .then(setCategories)
      .catch((err) => showToast(err.message));
  }, []);

  useEffect(() => {
    if (!hostToken) {
      setError('Отсутствует токен ведущего для этой комнаты. Создайте новую комнату на главной странице.');
      return;
    }

    const socket = createRoomSocket();
    socketRef.current = socket;

    const subscribe = () => {
      socket.emit(
        'room:subscribe',
        { code: code.toUpperCase(), role: 'HOST', token: hostToken },
        (res) => {
          if (res.ok && res.data) {
            setState(res.data);
            setError(null);
          } else {
            setError(res.error || 'Не удалось подключиться как ведущий');
          }
        }
      );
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
  }, [code, hostToken]);

  const emitAction = <T extends keyof any>(fn: (socket: TypedClientSocket) => void) => {
    if (!socketRef.current) return;
    fn(socketRef.current);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code.toUpperCase());
    setCopied(true);
    showToast(`Код комнаты ${code.toUpperCase()} скопирован`);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="studio-panel max-w-md w-full rounded-3xl p-6 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-rose-400">Доступ ограничен</h2>
          <p className="text-indigo-100 text-sm">{error}</p>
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
      <div className="min-h-screen flex items-center justify-center text-indigo-200">
        Загрузка панели ведущего...
      </div>
    );
  }

  const currentTurnPlayer = state.players.find((p) => p.id === state.currentTurnPlayerId);

  return (
    <div className="min-h-screen flex flex-col p-3 sm:p-5 max-w-[1600px] mx-auto gap-4">
      {/* Уведомление */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 rounded-2xl border border-amber-400/60 bg-slate-900/95 px-4 py-3 text-sm font-semibold text-amber-200 shadow-2xl animate-pop-in">
          {toast}
        </div>
      )}

      {/* Верхняя панель ведущего */}
      <header className="studio-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="font-display text-2xl font-black gold-text hover:opacity-90"
          >
            СВОЯК
          </button>

          <button
            type="button"
            onClick={handleCopyCode}
            title="Скопировать код комнаты"
            className="inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 font-display text-base font-black tracking-widest text-amber-300 hover:bg-amber-500/25 transition"
          >
            <span>{state.code}</span>
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          </button>

          <span className="rounded-xl bg-indigo-600/35 border border-indigo-400/30 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-indigo-100">
            Тур {state.currentRound} из 3
          </span>

          {currentTurnPlayer && state.status === 'PLAYING' && (
            <span className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 text-xs font-bold text-emerald-200">
              Ход: {currentTurnPlayer.name}
            </span>
          )}

          {state.status === 'PAUSED' && (
            <span className="rounded-xl bg-rose-500/25 border border-rose-400 px-3 py-1.5 text-xs font-bold uppercase text-rose-200 animate-pulse">
              ПАУЗА
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/tv/${state.code}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/70 px-3 py-2 text-xs sm:text-sm font-medium text-indigo-100 hover:border-amber-400 hover:text-amber-300 transition"
          >
            <Monitor className="h-4 w-4 text-amber-400" />
            <span className="hidden md:inline">Экран ТВ</span>
          </a>

          <button
            type="button"
            onClick={() => navigate('/library')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/70 px-3 py-2 text-xs sm:text-sm font-medium text-indigo-100 hover:border-amber-400 hover:text-amber-300 transition"
          >
            <BookOpen className="h-4 w-4 text-indigo-300" />
            <span className="hidden lg:inline">Библиотека</span>
          </button>

          {(state.status === 'PLAYING' || state.status === 'PAUSED') && (
            <>
              <button
                type="button"
                disabled={!state.canUndo}
                onClick={() =>
                  emitAction((s) =>
                    s.emit('host:undo', { code: state.code }, (res) => {
                      if (!res.ok && res.error) showToast(res.error);
                    })
                  )
                }
                title="Отменить последнее действие"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-slate-900/70 px-3 py-2 text-xs sm:text-sm font-medium text-amber-200 hover:border-amber-400 disabled:opacity-40 transition"
              >
                <Undo2 className="h-4 w-4" />
                <span className="hidden md:inline">Отмена</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  emitAction((s) =>
                    s.emit('host:togglePause', { code: state.code }, (res) => {
                      if (!res.ok && res.error) showToast(res.error);
                    })
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/70 px-3 py-2 text-xs sm:text-sm font-medium text-indigo-100 hover:border-amber-400 transition"
              >
                {state.status === 'PAUSED' ? (
                  <>
                    <Play className="h-4 w-4 text-emerald-400" />
                    <span className="hidden sm:inline">Продолжить</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4 text-amber-400" />
                    <span className="hidden sm:inline">Пауза</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Завершить игру досрочно и перейти к итогам?')) {
                    emitAction((s) =>
                      s.emit('host:finishGame', { code: state.code }, (res) => {
                        if (!res.ok && res.error) showToast(res.error);
                      })
                    );
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs sm:text-sm font-medium text-rose-200 hover:bg-rose-800/50 transition"
              >
                <Flag className="h-4 w-4" />
                <span className="hidden lg:inline">Завершить</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/70 px-3 py-2 text-xs sm:text-sm font-medium text-indigo-100 hover:border-amber-400 transition"
          >
            <History className="h-4 w-4 text-indigo-300" />
            <span className="hidden xl:inline">История</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title="Полноэкранный режим"
            className="rounded-xl border border-indigo-400/30 bg-slate-900/70 p-2 text-indigo-100 hover:border-amber-400 transition"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <SoundToggle />
        </div>
      </header>

      {/* Основная рабочая область */}
      {state.status === 'FINISHED' ? (
        <div className="py-4">
          <FinalResults
            standings={state.standings}
            history={state.history}
            isHost={true}
            onNewGame={() =>
              emitAction((s) =>
                s.emit('host:resetForNewGame', { code: state.code }, (res) => {
                  if (!res.ok && res.error) showToast(res.error);
                })
              )
            }
            onGoHome={() => navigate('/')}
          />
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 items-start">
          {/* Левая/центральная колонка */}
          <div className="min-w-0">
            {state.status === 'SETUP' && (
              <RoundSetup
                settings={state.settings}
                categories={categories}
                playerCount={state.players.length}
                onSaveSettings={(next: RoomSettings) =>
                  emitAction((s) =>
                    s.emit('host:updateSettings', { code: state.code, settings: next }, (res) => {
                      if (!res.ok && res.error) showToast(res.error);
                    })
                  )
                }
                onStartGame={() =>
                  emitAction((s) =>
                    s.emit('host:startGame', { code: state.code }, (res) => {
                      if (!res.ok && res.error) showToast(res.error);
                    })
                  )
                }
              />
            )}

            {(state.status === 'PLAYING' || state.status === 'PAUSED') && (
              <div className="studio-panel rounded-3xl p-4 sm:p-6">
                <GameBoard
                  categories={state.boardCategories}
                  values={state.boardValues}
                  cells={state.board}
                  interactive={state.status === 'PLAYING' && !state.activeQuestion && !state.activeModifier}
                  isHost={true}
                  onSelectCell={(cellId) =>
                    emitAction((s) =>
                      s.emit('game:selectCell', { code: state.code, cellId }, (res) => {
                        if (!res.ok && res.error) showToast(res.error);
                      })
                    )
                  }
                  onRestoreCell={(cellId) =>
                    emitAction((s) =>
                      s.emit('host:restoreCell', { code: state.code, cellId }, (res) => {
                        if (!res.ok && res.error) showToast(res.error);
                      })
                    )
                  }
                  onPlaceModifier={(cellId: string, modifierType: ModifierType | null) =>
                    emitAction((s) =>
                      s.emit(
                        'host:placeModifier',
                        { code: state.code, cellId, modifierType },
                        (res) => {
                          if (!res.ok && res.error) showToast(res.error);
                        }
                      )
                    )
                  }
                />
              </div>
            )}

            {state.status === 'ROUND_END' && (
              <div className="studio-panel rounded-3xl p-8 text-center space-y-6 animate-pop-in border-2 border-amber-400/50">
                <div className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">
                  Все вопросы раунда разыграны
                </div>
                <h2 className="font-display text-4xl font-black gold-text">
                  Тур {state.currentRound} завершен!
                </h2>
                <p className="text-indigo-200 max-w-lg mx-auto">
                  Счет игроков и история сохранены. Готовы перейти к более сложным вопросам и повышенным номиналам следующего тура?
                </p>
                <button
                  type="button"
                  onClick={() =>
                    emitAction((s) =>
                      s.emit('host:nextRound', { code: state.code }, (res) => {
                        if (!res.ok && res.error) showToast(res.error);
                      })
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 px-8 py-4 font-display text-lg font-black text-slate-950 shadow-2xl hover:brightness-110 transition animate-glow-gold"
                >
                  <span>Начать Тур {state.currentRound + 1}</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>

          {/* Правая колонка: панель игроков */}
          <aside className="studio-panel rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-indigo-400/20 pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-amber-400" />
                <h3 className="font-display text-base font-bold text-white">
                  Участники ({state.players.length})
                </h3>
              </div>
              <span className="text-xs text-indigo-300">Код: {state.code}</span>
            </div>

            <PlayerPanel
              players={state.players}
              currentTurnPlayerId={state.currentTurnPlayerId}
              buzzWinnerId={state.activeQuestion?.buzzWinnerId ?? state.activeModifier?.winnerId}
              nextPriorityPlayerId={state.nextPriorityPlayerId}
              isHost={true}
              onKick={(playerId) =>
                emitAction((s) =>
                  s.emit('host:kickPlayer', { code: state.code, playerId }, (res) => {
                    if (!res.ok && res.error) showToast(res.error);
                  })
                )
              }
              onSetTurn={(playerId) =>
                emitAction((s) =>
                  s.emit('host:setTurn', { code: state.code, playerId }, (res) => {
                    if (!res.ok && res.error) showToast(res.error);
                  })
                )
              }
              onManualScore={(playerId, mode, amount, reason) =>
                emitAction((s) =>
                  s.emit(
                    'host:manualScore',
                    { code: state.code, playerId, mode, amount, reason },
                    (res) => {
                      if (!res.ok && res.error) showToast(res.error);
                    }
                  )
                )
              }
            />
          </aside>
        </div>
      )}

      {/* Оверлеи активного вопроса и модификатора */}
      {state.activeQuestion && (
        <QuestionModal
          activeQuestion={state.activeQuestion}
          players={state.players}
          isHost={true}
          reopenBuzzerDefault={state.settings.reopenBuzzerOnWrong}
          onJudge={(verdict, customDelta, reopenBuzzer) =>
            emitAction((s) =>
              s.emit(
                'host:judgeAnswer',
                { code: state.code, verdict, customDelta, reopenBuzzer },
                (res) => {
                  if (!res.ok && res.error) showToast(res.error);
                }
              )
            )
          }
          onRevealAnswer={() =>
            emitAction((s) =>
              s.emit('host:revealAnswer', { code: state.code }, (res) => {
                if (!res.ok && res.error) showToast(res.error);
              })
            )
          }
          onReopenBuzzer={() =>
            emitAction((s) =>
              s.emit('host:reopenBuzzer', { code: state.code }, (res) => {
                if (!res.ok && res.error) showToast(res.error);
              })
            )
          }
        />
      )}

      {state.activeModifier && (
        <ModifierModal
          activeModifier={state.activeModifier}
          players={state.players}
          isHost={true}
          onSelectTarget={(targetPlayerId) =>
            emitAction((s) =>
              s.emit('game:selectModifierTarget', { code: state.code, targetPlayerId }, (res) => {
                if (!res.ok && res.error) showToast(res.error);
              })
            )
          }
          onClose={() =>
            emitAction((s) =>
              s.emit('host:closeModifier', { code: state.code }, (res) => {
                if (!res.ok && res.error) showToast(res.error);
              })
            )
          }
        />
      )}

      <HistoryDrawer
        open={historyOpen}
        history={state.history}
        canUndo={state.canUndo}
        onClose={() => setHistoryOpen(false)}
        onUndo={() =>
          emitAction((s) =>
            s.emit('host:undo', { code: state.code }, (res) => {
              if (!res.ok && res.error) showToast(res.error);
            })
          )
        }
      />
    </div>
  );
};
