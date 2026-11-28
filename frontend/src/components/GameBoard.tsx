import React, { useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { ALL_MODIFIER_TYPES, BoardCell, MODIFIER_CATALOG, ModifierType } from '@svoyak/shared';

interface GameBoardProps {
  categories: { id: string; name: string; description?: string | null }[];
  values: number[];
  cells: BoardCell[];
  interactive: boolean;
  isHost?: boolean;
  isTv?: boolean;
  compact?: boolean;
  onSelectCell?: (cellId: string) => void;
  onRestoreCell?: (cellId: string) => void;
  onPlaceModifier?: (cellId: string, modifierType: ModifierType | null) => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  categories,
  values,
  cells,
  interactive,
  isHost = false,
  isTv = false,
  compact = false,
  onSelectCell,
  onRestoreCell,
  onPlaceModifier,
}) => {
  const [modifierTargetCell, setModifierTargetCell] = useState<BoardCell | null>(null);

  const cellMap = new Map<string, BoardCell>();
  for (const c of cells) {
    cellMap.set(`${c.row}_${c.col}`, c);
  }

  const minGridWidth = compact
    ? Math.max(340, 128 + values.length * 62)
    : 640;

  const gridTemplateColumns = compact
    ? `minmax(122px, 1.4fr) repeat(${values.length}, minmax(56px, 1fr))`
    : `minmax(160px, 1.8fr) repeat(${values.length}, minmax(72px, 1fr))`;

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div
        className={`grid ${compact ? 'gap-1.5' : 'gap-2 sm:gap-3'}`}
        style={{
          minWidth: `${minGridWidth}px`,
          gridTemplateColumns,
        }}
      >
        {/* Заголовок номиналов */}
        <div
          className={`rounded-xl bg-slate-950/90 border border-indigo-500/20 font-bold uppercase tracking-wider text-indigo-300 flex items-center ${
            compact
              ? 'sticky left-0 z-10 px-2.5 py-1.5 text-[10px]'
              : 'px-3 py-2 text-xs tracking-widest'
          }`}
        >
          Категория
        </div>
        {values.map((v) => (
          <div
            key={v}
            className={`rounded-xl bg-slate-950/75 border border-amber-400/25 text-center font-display font-extrabold text-amber-300 tracking-wider ${
              compact ? 'px-1 py-1.5 text-xs' : 'px-2 py-2 text-sm sm:text-base'
            }`}
          >
            {v}
          </div>
        ))}

        {/* Строки категорий */}
        {categories.map((cat, rowIdx) => (
          <React.Fragment key={`${cat.id}_${rowIdx}`}>
            <div
              className={`tv-category-cell rounded-xl flex flex-col justify-center font-display font-bold uppercase tracking-wide text-indigo-50 ${
                isTv
                  ? 'min-h-[84px] px-4 py-2 text-lg sm:text-xl'
                  : compact
                  ? 'sticky left-0 z-10 min-h-[54px] px-2.5 py-1.5 text-[11px] leading-tight shadow-md'
                  : 'min-h-[68px] px-3 sm:px-4 py-2 text-xs sm:text-sm md:text-base'
              }`}
            >
              <span className={compact ? 'break-words' : 'line-clamp-2'}>{cat.name}</span>
              {cat.description && (
                <span
                  className={`font-sans font-normal normal-case tracking-normal text-indigo-200/80 mt-0.5 leading-snug ${
                    isTv
                      ? 'text-xs sm:text-sm line-clamp-2'
                      : compact
                      ? 'text-[9px] line-clamp-2'
                      : 'text-[11px] line-clamp-2'
                  }`}
                >
                  {cat.description}
                </span>
              )}
            </div>

            {values.map((val, colIdx) => {
              const cell = cellMap.get(`${rowIdx}_${colIdx}`);
              if (!cell) {
                return (
                  <div
                    key={`${rowIdx}_${colIdx}`}
                    className={compact ? 'min-h-[50px]' : 'min-h-[64px]'}
                  />
                );
              }

              // Использованная ячейка остается пустым пространством, чтобы таблица не перестраивалась
              if (cell.used) {
                return (
                  <div
                    key={cell.id}
                    className={`rounded-xl border border-dashed border-slate-800/60 bg-slate-950/20 flex items-center justify-center group relative ${
                      isTv ? 'min-h-[84px]' : compact ? 'min-h-[50px]' : 'min-h-[64px]'
                    }`}
                  >
                    {isHost && onRestoreCell && (
                      <button
                        type="button"
                        onClick={() => onRestoreCell(cell.id)}
                        title="Восстановить ячейку"
                        className="opacity-0 group-hover:opacity-100 transition inline-flex items-center gap-1 rounded-lg bg-slate-800/90 px-2 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-600 hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Вернуть
                      </button>
                    )}
                  </div>
                );
              }

              return (
                <div key={cell.id} className="relative group">
                  <button
                    type="button"
                    disabled={!interactive}
                    onClick={() => onSelectCell?.(cell.id)}
                    className={`tv-cell w-full h-full rounded-xl flex flex-col items-center justify-center font-display font-black tracking-tight active:scale-95 ${
                      isTv
                        ? 'min-h-[84px] text-3xl sm:text-4xl'
                        : compact
                        ? 'min-h-[50px] text-base sm:text-lg'
                        : 'min-h-[64px] text-xl sm:text-2xl md:text-3xl'
                    } ${
                      interactive
                        ? 'cursor-pointer ring-1 ring-amber-400/30'
                        : 'cursor-default opacity-85'
                    }`}
                  >
                    <span className="gold-text drop-shadow">{val}</span>
                    {isHost && cell.isModifier && cell.modifierType && (
                      <span
                        title={`Модификатор: ${MODIFIER_CATALOG[cell.modifierType].name}`}
                        className="mt-0.5 inline-flex items-center gap-0.5 rounded-full bg-fuchsia-600/80 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-white"
                      >
                        {MODIFIER_CATALOG[cell.modifierType].icon} МОД
                      </span>
                    )}
                  </button>

                  {/* Кнопка ручной установки модификатора для ведущего */}
                  {isHost && onPlaceModifier && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setModifierTargetCell(cell);
                      }}
                      title="Назначить или убрать модификатор"
                      className="opacity-0 group-hover:opacity-100 absolute top-1 right-1 rounded-md bg-slate-950/85 p-1 text-amber-300 hover:bg-fuchsia-600 hover:text-white transition"
                    >
                      <Sparkles className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>

      {/* Модалка ручной установки модификатора на ячейку */}
      {modifierTargetCell && onPlaceModifier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="studio-panel w-full max-w-md rounded-2xl p-5 animate-pop-in">
            <h3 className="font-display text-lg font-bold text-amber-300">
              Модификатор для ячейки
            </h3>
            <p className="mt-1 text-sm text-indigo-200">
              {modifierTargetCell.categoryName} — {modifierTargetCell.value}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2 max-h-72 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => {
                  onPlaceModifier(modifierTargetCell.id, null);
                  setModifierTargetCell(null);
                }}
                className={`rounded-xl border px-3 py-2 text-left text-sm transition ${
                  !modifierTargetCell.isModifier
                    ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                    : 'border-indigo-500/30 bg-slate-900/70 text-slate-200 hover:border-indigo-400'
                }`}
              >
                Обычный вопрос (без модификатора)
              </button>
              {ALL_MODIFIER_TYPES.map((type) => {
                const def = MODIFIER_CATALOG[type];
                const selected = modifierTargetCell.modifierType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      onPlaceModifier(modifierTargetCell.id, type);
                      setModifierTargetCell(null);
                    }}
                    className={`rounded-xl border px-3 py-2 text-left text-sm transition flex items-start gap-2.5 ${
                      selected
                        ? 'border-fuchsia-400 bg-fuchsia-500/20 text-white'
                        : 'border-indigo-500/30 bg-slate-900/70 text-slate-200 hover:border-fuchsia-400/60'
                    }`}
                  >
                    <span className="text-lg">{def.icon}</span>
                    <div>
                      <div className="font-semibold text-white">{def.name}</div>
                      <div className="text-xs text-indigo-200/80">{def.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setModifierTargetCell(null)}
                className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
