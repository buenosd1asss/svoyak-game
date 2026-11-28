import React, { useState } from 'react';
import { Award, History, Home, RotateCcw, Trophy } from 'lucide-react';
import { FinalStanding, GameEventLog } from '@svoyak/shared';

interface FinalResultsProps {
  standings: FinalStanding[];
  history: GameEventLog[];
  isHost: boolean;
  onNewGame?: () => void;
  onGoHome: () => void;
}

export const FinalResults: React.FC<FinalResultsProps> = ({
  standings,
  history,
  isHost,
  onNewGame,
  onGoHome,
}) => {
  const [showHistory, setShowHistory] = useState(false);

  const winners = standings.filter((s) => s.isWinner);
  const isTieWin = winners.length > 1;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-pop-in">
      <div className="studio-panel rounded-3xl p-6 sm:p-10 text-center border-2 border-amber-400/60">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-600 text-slate-950 shadow-2xl animate-glow-gold">
          <Trophy className="h-10 w-10" />
        </div>

        <div className="text-xs font-bold uppercase tracking-[0.3em] text-amber-300">
          Финал игры «СВОЯК»
        </div>
        <h1 className="mt-2 font-display text-3xl sm:text-5xl font-black gold-text">
          {winners.length === 0
            ? 'Игра завершена'
            : isTieWin
            ? `Ничья! Победители: ${winners.map((w) => w.name).join(' и ')}`
            : `Победитель: ${winners[0].name}!`}
        </h1>

        {winners.length > 0 && (
          <p className="mt-2 text-lg text-indigo-200">
            Итоговый результат лидера:{' '}
            <strong className="font-display text-2xl text-amber-300">{winners[0].score}</strong>{' '}
            баллов
          </p>
        )}

        {/* Таблица итоговых мест */}
        <div className="mt-8 space-y-3 text-left">
          {standings.map((row) => (
            <div
              key={row.playerId}
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
                row.isWinner
                  ? 'border-amber-400 bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-transparent shadow-lg'
                  : 'border-indigo-500/25 bg-slate-900/70'
              }`}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl font-display text-xl font-black ${
                    row.rank === 1
                      ? 'bg-amber-400 text-slate-950'
                      : row.rank === 2
                      ? 'bg-slate-300 text-slate-950'
                      : row.rank === 3
                      ? 'bg-amber-700 text-white'
                      : 'bg-slate-800 text-indigo-200'
                  }`}
                >
                  {row.rank}
                </div>
                <div>
                  <div className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                    {row.name}
                    {row.isWinner && <Award className="h-5 w-5 text-amber-400" />}
                    {row.isTie && (
                      <span className="rounded-md bg-indigo-500/30 px-2 py-0.5 text-[11px] font-sans font-semibold text-indigo-200">
                        Ничья
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-indigo-300">
                    {row.rank === 1
                      ? 'Лидер таблицы'
                      : `Отставание от лидера: -${row.gapFromLeader} • от предыдущего: -${row.gapFromPrevious}`}
                  </div>
                </div>
              </div>

              <div
                className={`font-display text-2xl sm:text-3xl font-black ${
                  row.score < 0 ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {row.score}
              </div>
            </div>
          ))}
        </div>

        {/* Кнопки действий */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {isHost && onNewGame && (
            <button
              type="button"
              onClick={onNewGame}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 px-6 py-3.5 font-display font-extrabold text-slate-950 shadow-lg hover:brightness-110 transition"
            >
              <RotateCcw className="h-5 w-5" />
              Начать новую игру
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-2 rounded-2xl border border-indigo-400/40 bg-indigo-950/70 px-5 py-3.5 text-sm font-bold text-indigo-100 hover:border-amber-400 transition"
          >
            <History className="h-4 w-4" />
            {showHistory ? 'Скрыть историю игры' : 'Полная история игры'}
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-600 bg-slate-900/80 px-5 py-3.5 text-sm font-bold text-slate-200 hover:bg-slate-800 transition"
          >
            <Home className="h-4 w-4" />
            Главное меню
          </button>
        </div>
      </div>

      {showHistory && (
        <div className="studio-panel rounded-2xl p-5 space-y-2 max-h-96 overflow-y-auto">
          <h3 className="font-display text-lg font-bold text-amber-300 mb-3">
            Хронология событий и изменений счета
          </h3>
          {history.map((ev) => (
            <div
              key={ev.id}
              className="rounded-xl border border-indigo-500/20 bg-slate-950/60 p-3 text-sm flex flex-wrap justify-between gap-2"
            >
              <div>
                <span className="text-xs font-bold text-indigo-400 mr-2">[Тур {ev.roundNumber}]</span>
                <span className="text-slate-100">{ev.message}</span>
              </div>
              <span className="text-xs text-slate-400">
                {new Date(ev.createdAt).toLocaleTimeString('ru-RU')}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
