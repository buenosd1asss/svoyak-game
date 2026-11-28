import React from 'react';
import { ActiveModifierState, MODIFIER_CATALOG, PlayerState } from '@svoyak/shared';

interface ModifierModalProps {
  activeModifier: ActiveModifierState;
  players: PlayerState[];
  isHost: boolean;
  currentPlayerId?: string;
  onSelectTarget?: (targetPlayerId: string) => void;
  onClose?: () => void;
}

export const ModifierModal: React.FC<ModifierModalProps> = ({
  activeModifier,
  players,
  isHost,
  currentPlayerId,
  onSelectTarget,
  onClose,
}) => {
  const def = MODIFIER_CATALOG[activeModifier.modifierType];
  const canPickTarget =
    activeModifier.awaitingTarget &&
    (isHost || (currentPlayerId && currentPlayerId === activeModifier.winnerId));

  const targetCandidates = players.filter((p) => p.id !== activeModifier.winnerId);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md">
      <div className="studio-panel w-full max-w-2xl rounded-3xl p-6 sm:p-8 border-2 border-fuchsia-400/70 animate-pop-in text-center">
        <div
          className={`mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br ${def.color} text-4xl shadow-2xl`}
        >
          {def.icon}
        </div>

        <div className="text-xs font-bold uppercase tracking-[0.25em] text-fuchsia-300">
          Специальный модификатор
        </div>
        <h2 className="mt-1 font-display text-3xl sm:text-4xl font-black text-white">
          {def.name}
        </h2>
        <p className="mt-2 text-base text-indigo-100">{def.description}</p>
        <p className="mt-1 text-xs text-indigo-300/80">{def.rules}</p>

        <div className="mt-6">
          {activeModifier.buzzerOpen && (
            <div className="rounded-2xl border border-amber-400/50 bg-amber-500/15 p-4 text-amber-200 font-display font-bold text-lg animate-pulse">
              Жмите кнопку! Кто первый — того и модификатор!
            </div>
          )}

          {activeModifier.winnerName && !activeModifier.resolved && (
            <div className="rounded-2xl border border-fuchsia-400/50 bg-fuchsia-500/15 p-4">
              <div className="text-sm text-fuchsia-200">Модификатор получил(а):</div>
              <div className="font-display text-2xl font-black text-white mt-0.5">
                {activeModifier.winnerName}
              </div>

              {activeModifier.awaitingTarget && (
                <div className="mt-4">
                  <div className="text-sm font-semibold text-amber-300 mb-3">
                    {canPickTarget
                      ? 'Выберите участника для применения эффекта:'
                      : `Ожидаем, пока ${activeModifier.winnerName} выберет участника...`}
                  </div>
                  {canPickTarget && onSelectTarget && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {targetCandidates.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onSelectTarget(p.id)}
                          className="rounded-xl border border-indigo-400/40 bg-slate-900/80 px-4 py-3 text-left hover:border-amber-400 hover:bg-indigo-900/60 transition flex items-center justify-between"
                        >
                          <span className="font-bold text-white">{p.name}</span>
                          <span className="font-display font-bold text-amber-300">{p.score}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeModifier.resolved && activeModifier.summary && (
            <div className="rounded-2xl border border-emerald-400/50 bg-emerald-500/15 p-5 animate-flash-win">
              <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                Эффект применен
              </div>
              <div className="mt-1 font-display text-xl font-bold text-white">
                {activeModifier.summary}
              </div>
            </div>
          )}
        </div>

        {isHost && onClose && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 px-8 py-3 font-display font-extrabold text-slate-950 shadow-lg hover:brightness-110 transition"
            >
              {activeModifier.resolved ? 'Вернуться к игровому полю' : 'Закрыть модификатор'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
