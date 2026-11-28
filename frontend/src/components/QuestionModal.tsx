import React, { useState } from 'react';
import { CheckCircle2, Eye, RefreshCw, SkipForward, XCircle, Zap, Shield } from 'lucide-react';
import { ActiveQuestionState, PlayerState } from '@svoyak/shared';

interface QuestionModalProps {
  activeQuestion: ActiveQuestionState;
  players: PlayerState[];
  isHost: boolean;
  reopenBuzzerDefault: boolean;
  onJudge?: (verdict: 'CORRECT' | 'WRONG' | 'SKIP', customDelta?: number, reopenBuzzer?: boolean) => void;
  onRevealAnswer?: () => void;
  onReopenBuzzer?: () => void;
}

export const QuestionModal: React.FC<QuestionModalProps> = ({
  activeQuestion,
  players,
  isHost,
  reopenBuzzerDefault,
  onJudge,
  onRevealAnswer,
  onReopenBuzzer,
}) => {
  const [customDeltaStr, setCustomDeltaStr] = useState('');
  const winner = players.find((p) => p.id === activeQuestion.buzzWinnerId);

  const parsedCustomDelta =
    customDeltaStr.trim() !== '' && !Number.isNaN(Number(customDeltaStr))
      ? Math.trunc(Number(customDeltaStr))
      : undefined;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-3 sm:p-6 backdrop-blur-md overflow-y-auto">
      <div className="studio-panel w-full max-w-4xl rounded-3xl p-5 sm:p-8 border-2 border-amber-400/50 animate-pop-in my-auto">
        {/* Шапка вопроса */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-400/25 pb-4">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-indigo-600/40 border border-indigo-400/40 px-3 py-1.5 text-xs sm:text-sm font-bold uppercase tracking-wider text-indigo-100">
              {activeQuestion.question.categoryName}
            </span>
            <span className="font-display text-2xl sm:text-3xl font-black gold-text">
              {activeQuestion.question.value}
            </span>
          </div>

          <div className="text-xs sm:text-sm font-semibold">
            {activeQuestion.buzzerOpen ? (
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 border border-emerald-400/50 px-3 py-1 text-emerald-300 animate-pulse">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Кнопка открыта — ждем нажатия!
              </span>
            ) : activeQuestion.buzzWinnerName ? (
              <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/25 border border-amber-400 px-3 py-1 text-amber-200 animate-flash-win">
                ⚡ Отвечает: {activeQuestion.buzzWinnerName}
              </span>
            ) : null}
          </div>
        </div>

        {/* Текст вопроса и изображение */}
        <div className="py-6 sm:py-8 text-center space-y-6">
          <h2 className="font-display text-xl sm:text-3xl md:text-4xl font-extrabold leading-snug text-white drop-shadow">
            {activeQuestion.question.text}
          </h2>

          {activeQuestion.question.imageUrl && (
            <div className="flex justify-center">
              <img
                src={activeQuestion.question.imageUrl}
                alt="Иллюстрация к вопросу"
                className="max-h-[360px] w-auto rounded-2xl border-2 border-indigo-400/40 shadow-2xl object-contain bg-slate-950/60"
              />
            </div>
          )}
        </div>

        {/* Блок победителя нажатия */}
        {winner && (
          <div className="mb-5 rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-500/20 p-4 flex flex-wrap items-center justify-between gap-4 animate-flash-win">
            <div>
              <div className="text-xs uppercase tracking-widest text-amber-300 font-bold">
                {activeQuestion.priorityPlayerId === winner.id
                  ? 'Приоритетное право ответа (модификатор)'
                  : 'Первым нажал кнопку'}
              </div>
              <div className="font-display text-2xl sm:text-3xl font-black text-white mt-0.5 flex items-center gap-3">
                {winner.name}
                {winner.buffs.doubleNext && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2 py-0.5 text-xs font-bold text-slate-950">
                    <Zap className="h-3.5 w-3.5" /> x2
                  </span>
                )}
                {winner.buffs.shieldActive && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2 py-0.5 text-xs font-bold text-slate-950">
                    <Shield className="h-3.5 w-3.5" /> Защита
                  </span>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-indigo-200 uppercase">Текущий счет</div>
              <div className="font-display text-2xl font-extrabold text-amber-300">{winner.score}</div>
            </div>
          </div>
        )}

        {/* Правильный ответ (виден ведущему всегда, на ТВ — только после revealAnswer) */}
        {activeQuestion.answer && (
          <div className="mb-6 rounded-2xl border border-emerald-400/40 bg-emerald-950/40 p-4 text-left">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">
              {isHost ? 'Правильный ответ (только для ведущего)' : 'Правильный ответ'}
            </div>
            <div className="mt-1 font-display text-xl sm:text-2xl font-bold text-emerald-100">
              {activeQuestion.answer}
            </div>
            {activeQuestion.explanation && (
              <p className="mt-1.5 text-sm text-emerald-200/80">{activeQuestion.explanation}</p>
            )}
          </div>
        )}

        {/* Панель управления ведущего */}
        {isHost && onJudge && (
          <div className="space-y-4 border-t border-indigo-400/25 pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!winner}
                onClick={() => onJudge('CORRECT', parsedCustomDelta)}
                className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 py-3.5 font-display text-base font-extrabold text-white shadow-lg hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <CheckCircle2 className="h-5 w-5" />
                Правильно
              </button>

              <button
                type="button"
                disabled={!winner}
                onClick={() => onJudge('WRONG', parsedCustomDelta, reopenBuzzerDefault)}
                className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-rose-500 to-rose-700 px-5 py-3.5 font-display text-base font-extrabold text-white shadow-lg hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <XCircle className="h-5 w-5" />
                Неправильно
              </button>

              {winner && !reopenBuzzerDefault && (
                <button
                  type="button"
                  onClick={() => onJudge('WRONG', parsedCustomDelta, true)}
                  title="Списать баллы и дать другим игрокам нажать кнопку"
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-amber-400/60 bg-amber-500/15 px-4 py-3.5 text-sm font-bold text-amber-200 hover:bg-amber-500/25 transition"
                >
                  <RefreshCw className="h-4 w-4" />
                  Неверно + перехват
                </button>
              )}

              <button
                type="button"
                onClick={() => onJudge('SKIP')}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-600 bg-slate-800/80 px-4 py-3.5 text-sm font-bold text-slate-200 hover:bg-slate-700 transition"
              >
                <SkipForward className="h-4 w-4" />
                Пропустить
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2">
                <label className="text-xs text-indigo-200 whitespace-nowrap">
                  Своя сумма (+/-):
                </label>
                <input
                  type="number"
                  value={customDeltaStr}
                  onChange={(e) => setCustomDeltaStr(e.target.value)}
                  placeholder={`по умолч. ±${activeQuestion.question.value}`}
                  className="w-44 rounded-xl border border-indigo-400/30 bg-slate-950/70 px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onReopenBuzzer && !activeQuestion.buzzerOpen && (
                  <button
                    type="button"
                    onClick={onReopenBuzzer}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-950/70 px-3 py-1.5 text-xs font-semibold text-indigo-100 hover:border-amber-400"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Сбросить нажатие
                  </button>
                )}
                {onRevealAnswer && !activeQuestion.answerRevealed && (
                  <button
                    type="button"
                    onClick={onRevealAnswer}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/70"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Показать ответ на ТВ
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
