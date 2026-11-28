import React from 'react';
import { History, Undo2, X } from 'lucide-react';
import { GameEventLog } from '@svoyak/shared';

interface HistoryDrawerProps {
  open: boolean;
  history: GameEventLog[];
  canUndo: boolean;
  onClose: () => void;
  onUndo?: () => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  open,
  history,
  canUndo,
  onClose,
  onUndo,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
      <div className="studio-panel h-full w-full max-w-md flex flex-col border-l border-indigo-400/30 p-5">
        <div className="flex items-center justify-between border-b border-indigo-400/20 pb-3">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-amber-400" />
            <h3 className="font-display text-lg font-bold text-white">Журнал игры и баллов</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {onUndo && (
          <div className="py-3 border-b border-indigo-400/15">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-sm font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <Undo2 className="h-4 w-4" />
              Отменить последнее действие
            </button>
          </div>
        )}

        <div className="mt-3 flex-1 overflow-y-auto space-y-2 pr-1">
          {history.map((ev) => (
            <div
              key={ev.id}
              className="rounded-xl border border-indigo-500/20 bg-slate-950/60 p-3 text-sm"
            >
              <div className="flex items-center justify-between text-[11px] text-indigo-300/80 mb-1">
                <span>Тур {ev.roundNumber}</span>
                <span>{new Date(ev.createdAt).toLocaleTimeString('ru-RU')}</span>
              </div>
              <div className="text-slate-100">{ev.message}</div>
              {typeof ev.delta === 'number' && ev.delta !== 0 && (
                <div
                  className={`mt-1 text-xs font-bold ${
                    ev.delta > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  Изменение счета: {ev.delta > 0 ? `+${ev.delta}` : ev.delta}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
