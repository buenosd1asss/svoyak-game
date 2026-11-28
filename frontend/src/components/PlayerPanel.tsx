import React, { useState } from 'react';
import { Crown, Edit3, Shield, Trash2, UserCheck, Wifi, WifiOff, Zap } from 'lucide-react';
import { PlayerState } from '@svoyak/shared';

interface PlayerPanelProps {
  players: PlayerState[];
  currentTurnPlayerId: string | null;
  buzzWinnerId?: string | null;
  nextPriorityPlayerId?: string | null;
  isHost?: boolean;
  onKick?: (playerId: string) => void;
  onSetTurn?: (playerId: string) => void;
  onManualScore?: (
    playerId: string,
    mode: 'ADD' | 'SUBTRACT' | 'SET',
    amount: number,
    reason?: string
  ) => void;
}

export const PlayerPanel: React.FC<PlayerPanelProps> = ({
  players,
  currentTurnPlayerId,
  buzzWinnerId,
  nextPriorityPlayerId,
  isHost = false,
  onKick,
  onSetTurn,
  onManualScore,
}) => {
  const [editingPlayer, setEditingPlayer] = useState<PlayerState | null>(null);
  const [mode, setMode] = useState<'ADD' | 'SUBTRACT' | 'SET'>('ADD');
  const [amount, setAmount] = useState('100');
  const [reason, setReason] = useState('');

  const handleApplyScore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayer || !onManualScore) return;
    const num = Math.trunc(Number(amount));
    if (Number.isNaN(num)) return;
    onManualScore(editingPlayer.id, mode, num, reason.trim() || undefined);
    setEditingPlayer(null);
    setReason('');
  };

  return (
    <div className="space-y-2.5">
      {players.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-indigo-400/30 bg-slate-950/40 p-6 text-center text-sm text-indigo-200/70">
          Пока нет подключенных игроков. Отправьте участникам код комнаты!
        </div>
      ) : (
        players.map((p) => {
          const isTurn = p.id === currentTurnPlayerId;
          const isAnswering = p.id === buzzWinnerId;
          const isPriority = p.id === nextPriorityPlayerId;

          return (
            <div
              key={p.id}
              className={`rounded-2xl border p-3.5 transition ${
                isAnswering
                  ? 'border-amber-400 bg-amber-500/20 shadow-lg'
                  : isTurn
                  ? 'border-indigo-400 bg-indigo-900/45'
                  : 'border-indigo-500/20 bg-slate-900/65'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {p.connected ? (
                      <Wifi className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <WifiOff className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    )}
                    <span className="font-display font-bold text-white truncate">{p.name}</span>
                    {isTurn && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400/20 border border-amber-400/50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                        <Crown className="h-2.5 w-2.5" /> Ход
                      </span>
                    )}
                    {isPriority && (
                      <span className="rounded-md bg-cyan-500/20 border border-cyan-400/50 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                        🎯 Приоритет
                      </span>
                    )}
                  </div>

                  {/* Баффы игрока */}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {p.buffs.doubleNext && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                        <Zap className="h-2.5 w-2.5" /> Удвоение x2
                      </span>
                    )}
                    {p.buffs.shieldActive && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">
                        <Shield className="h-2.5 w-2.5" /> Защита
                      </span>
                    )}
                    {p.buffs.extraTurns > 0 && (
                      <span className="rounded bg-yellow-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-yellow-200">
                        ⭐ Доп. ход ({p.buffs.extraTurns})
                      </span>
                    )}
                    {!p.connected && (
                      <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                        Отключен
                      </span>
                    )}
                  </div>
                </div>

                {/* Счет и дельта */}
                <div className="text-right shrink-0">
                  <div
                    className={`font-display text-xl font-black ${
                      p.score < 0 ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {p.score}
                  </div>
                  {p.lastDelta !== null && p.lastDelta !== 0 && (
                    <div
                      className={`text-xs font-bold ${
                        p.lastDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {p.lastDelta > 0 ? `+${p.lastDelta}` : p.lastDelta}
                    </div>
                  )}
                </div>
              </div>

              {/* Действия ведущего */}
              {isHost && (
                <div className="mt-2.5 flex items-center gap-1.5 border-t border-indigo-500/15 pt-2">
                  {onManualScore && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlayer(p);
                        setMode('ADD');
                        setAmount('100');
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800/80 px-2 py-1 text-xs font-medium text-indigo-100 hover:bg-indigo-700 transition"
                    >
                      <Edit3 className="h-3 w-3" /> Баллы
                    </button>
                  )}
                  {onSetTurn && !isTurn && (
                    <button
                      type="button"
                      onClick={() => onSetTurn(p.id)}
                      title="Передать ход игроку"
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800/80 px-2 py-1 text-xs font-medium text-amber-200 hover:bg-amber-600/40 transition"
                    >
                      <UserCheck className="h-3 w-3" /> Ход
                    </button>
                  )}
                  {onKick && (
                    <button
                      type="button"
                      onClick={() => onKick(p.id)}
                      title="Удалить игрока"
                      className="rounded-lg bg-slate-800/80 p-1.5 text-rose-300 hover:bg-rose-600 hover:text-white transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}

      {/* Модалка ручного редактирования счета */}
      {editingPlayer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleApplyScore}
            className="studio-panel w-full max-w-sm rounded-2xl p-5 animate-pop-in space-y-4"
          >
            <div>
              <h3 className="font-display text-lg font-bold text-amber-300">
                Изменить счет: {editingPlayer.name}
              </h3>
              <p className="text-xs text-indigo-200">Текущий счет: {editingPlayer.score}</p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['ADD', 'SUBTRACT', 'SET'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-xl py-2 text-xs font-bold border transition ${
                    mode === m
                      ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                      : 'border-indigo-500/30 bg-slate-900/70 text-slate-300'
                  }`}
                >
                  {m === 'ADD' ? 'Начислить' : m === 'SUBTRACT' ? 'Снять' : 'Установить'}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs text-indigo-200 mb-1">Сумма баллов</label>
              <input
                type="number"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-indigo-200 mb-1">Комментарий (необязательно)</label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Например: бонус за точность"
                className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPlayer(null)}
                className="rounded-xl bg-slate-800 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                Применить
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
