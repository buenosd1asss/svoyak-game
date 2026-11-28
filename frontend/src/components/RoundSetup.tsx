import React, { useState } from 'react';
import { AlertTriangle, Check, Play, Settings2, Sparkles } from 'lucide-react';
import {
  ALL_MODIFIER_TYPES,
  CategoryDTO,
  MODIFIER_CATALOG,
  ModifierType,
  RoomSettings,
} from '@svoyak/shared';

interface RoundSetupProps {
  settings: RoomSettings;
  categories: CategoryDTO[];
  playerCount: number;
  onSaveSettings: (next: RoomSettings) => void;
  onStartGame: () => void;
}

export const RoundSetup: React.FC<RoundSetupProps> = ({
  settings,
  categories,
  playerCount,
  onSaveSettings,
  onStartGame,
}) => {
  const [activeTab, setActiveTab] = useState<number>(1);
  const [localSettings, setLocalSettings] = useState<RoomSettings>(settings);

  const updateAndSave = (next: RoomSettings) => {
    setLocalSettings(next);
    onSaveSettings(next);
  };

  const currentRoundCfg = localSettings.rounds.find((r) => r.roundNumber === activeTab)!;

  const toggleCategory = (catId: string) => {
    const exists = currentRoundCfg.categoryIds.includes(catId);
    let nextIds: string[];
    if (exists) {
      nextIds = currentRoundCfg.categoryIds.filter((id) => id !== catId);
    } else {
      if (currentRoundCfg.categoryIds.length >= currentRoundCfg.maxCategories) return;
      nextIds = [...currentRoundCfg.categoryIds, catId];
    }

    const nextRounds = localSettings.rounds.map((r) =>
      r.roundNumber === activeTab ? { ...r, categoryIds: nextIds } : r
    );
    updateAndSave({ ...localSettings, rounds: nextRounds });
  };

  const handleValuesChange = (raw: string) => {
    const nums = raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n >= 10);
    if (nums.length === 0) return;
    const nextRounds = localSettings.rounds.map((r) =>
      r.roundNumber === activeTab ? { ...r, values: nums } : r
    );
    updateAndSave({ ...localSettings, rounds: nextRounds });
  };

  const handleMaxCatsChange = (maxCategories: number) => {
    const clamped = Math.max(1, Math.min(12, maxCategories));
    const nextRounds = localSettings.rounds.map((r) =>
      r.roundNumber === activeTab
        ? { ...r, maxCategories: clamped, categoryIds: r.categoryIds.slice(0, clamped) }
        : r
    );
    updateAndSave({ ...localSettings, rounds: nextRounds });
  };

  const toggleModifier = (type: ModifierType) => {
    const exists = localSettings.modifiers.enabledTypes.includes(type);
    const enabledTypes = exists
      ? localSettings.modifiers.enabledTypes.filter((t) => t !== type)
      : [...localSettings.modifiers.enabledTypes, type];
    updateAndSave({
      ...localSettings,
      modifiers: { ...localSettings.modifiers, enabledTypes },
    });
  };

  // Проверяем предупреждения о нехватке вопросов
  const warnings: string[] = [];
  for (const r of localSettings.rounds) {
    if (r.categoryIds.length === 0) {
      warnings.push(`Тур ${r.roundNumber}: не выбрана ни одна категория.`);
    }
    for (const cid of r.categoryIds) {
      const cat = categories.find((c) => c.id === cid);
      if (cat && (cat.questionCount ?? 0) < r.values.length) {
        warnings.push(
          `Тур ${r.roundNumber}: в категории «${cat.name}» только ${cat.questionCount ?? 0} вопросов, нужно ${r.values.length}.`
        );
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Вкладки туров */}
      <div className="studio-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-xl font-extrabold text-white">
              Настройка трех туров
            </h2>
          </div>

          <div className="flex gap-2">
            {[1, 2, 3].map((num) => {
              const cfg = localSettings.rounds.find((r) => r.roundNumber === num)!;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setActiveTab(num)}
                  className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                    activeTab === num
                      ? 'bg-amber-400 text-slate-950 shadow-lg'
                      : 'bg-slate-900/80 text-indigo-200 border border-indigo-500/30 hover:border-amber-400/50'
                  }`}
                >
                  Тур {num}{' '}
                  <span className="opacity-75">
                    ({cfg.categoryIds.length}/{cfg.maxCategories})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Параметры выбранного тура */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5 rounded-xl bg-slate-950/60 border border-indigo-500/20 p-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-1">
              Номиналы вопросов (через запятую)
            </label>
            <input
              type="text"
              defaultValue={currentRoundCfg.values.join(', ')}
              key={`vals_${activeTab}`}
              onBlur={(e) => handleValuesChange(e.target.value)}
              className="w-full rounded-xl border border-indigo-400/30 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Вопросов на категорию: {currentRoundCfg.values.length}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-1">
              Максимум категорий в туре {activeTab}
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={currentRoundCfg.maxCategories}
              onChange={(e) => handleMaxCatsChange(Number(e.target.value))}
              className="w-32 rounded-xl border border-indigo-400/30 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Сетка категорий из библиотеки */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
          {categories.map((cat) => {
            const selected = currentRoundCfg.categoryIds.includes(cat.id);
            const enough = (cat.questionCount ?? 0) >= currentRoundCfg.values.length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => toggleCategory(cat.id)}
                className={`rounded-xl border p-3 text-left transition flex items-start justify-between gap-2 ${
                  selected
                    ? 'border-amber-400 bg-amber-400/15'
                    : 'border-indigo-500/25 bg-slate-900/70 hover:border-indigo-400/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-white truncate">{cat.name}</div>
                  {cat.description && (
                    <div className="text-[11px] text-indigo-200/75 line-clamp-2 mt-0.5 leading-snug">
                      {cat.description}
                    </div>
                  )}
                  <div
                    className={`text-xs mt-0.5 ${
                      enough ? 'text-indigo-300' : 'text-rose-400 font-semibold'
                    }`}
                  >
                    Вопросов: {cat.questionCount ?? 0}
                    {!enough && ` (нужно ${currentRoundCfg.values.length})`}
                  </div>
                </div>
                <div
                  className={`h-5 w-5 rounded-md flex items-center justify-center shrink-0 ${
                    selected ? 'bg-amber-400 text-slate-950' : 'border border-indigo-400/40'
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Настройки правил и модификаторов */}
      <div className="studio-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-fuchsia-400" />
          <h3 className="font-display text-lg font-bold text-white">Правила игры и модификаторы</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex items-start gap-3 rounded-xl border border-indigo-500/25 bg-slate-900/60 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={localSettings.reopenBuzzerOnWrong}
              onChange={(e) =>
                updateAndSave({ ...localSettings, reopenBuzzerOnWrong: e.target.checked })
              }
              className="mt-1 h-4 w-4 accent-amber-400"
            />
            <div>
              <div className="text-sm font-semibold text-white">
                Перехват после неправильного ответа
              </div>
              <div className="text-xs text-indigo-200/75">
                Если игрок ошибся, кнопка автоматически открывается повторно для остальных участников.
              </div>
            </div>
          </label>

          <label className="flex items-start gap-3 rounded-xl border border-indigo-500/25 bg-slate-900/60 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={localSettings.allowPlayerCellSelect}
              onChange={(e) =>
                updateAndSave({ ...localSettings, allowPlayerCellSelect: e.target.checked })
              }
              className="mt-1 h-4 w-4 accent-amber-400"
            />
            <div>
              <div className="text-sm font-semibold text-white">
                Игрок в свой ход может выбирать ячейку
              </div>
              <div className="text-xs text-indigo-200/75">
                Ведущий всегда может выбрать любую ячейку, но активный игрок также сможет сделать выбор.
              </div>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-semibold text-indigo-200 mb-1">
              Вероятность появления модификатора: {localSettings.modifiers.spawnProbability}%
            </label>
            <input
              type="range"
              min={0}
              max={35}
              value={localSettings.modifiers.spawnProbability}
              onChange={(e) =>
                updateAndSave({
                  ...localSettings,
                  modifiers: {
                    ...localSettings.modifiers,
                    spawnProbability: Number(e.target.value),
                  },
                })
              }
              className="w-full accent-fuchsia-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-indigo-200 mb-1">
              Сумма для «Кражи баллов»
            </label>
            <input
              type="number"
              min={50}
              step={50}
              value={localSettings.modifiers.stealAmount}
              onChange={(e) =>
                updateAndSave({
                  ...localSettings,
                  modifiers: {
                    ...localSettings.modifiers,
                    stealAmount: Math.max(50, Number(e.target.value) || 300),
                  },
                })
              }
              className="w-36 rounded-xl border border-indigo-400/30 bg-slate-900 px-3 py-1.5 text-sm text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          {ALL_MODIFIER_TYPES.map((type) => {
            const def = MODIFIER_CATALOG[type];
            const active = localSettings.modifiers.enabledTypes.includes(type);
            return (
              <button
                key={type}
                type="button"
                onClick={() => toggleModifier(type)}
                className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                  active
                    ? 'border-fuchsia-400/70 bg-fuchsia-500/20 text-white'
                    : 'border-slate-700 bg-slate-900/50 text-slate-400'
                }`}
              >
                <span className="mr-1">{def.icon}</span>
                <span className="font-semibold">{def.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Предупреждения и кнопка старта */}
      {warnings.length > 0 && (
        <div className="rounded-2xl border border-amber-400/50 bg-amber-500/10 p-4 text-sm text-amber-200 space-y-1">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            Проверьте состав туров перед стартом:
          </div>
          {warnings.map((w, idx) => (
            <div key={idx} className="text-xs pl-6">
              • {w}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm text-indigo-200">
          Подключено игроков: <strong className="text-amber-300">{playerCount}</strong>
          {playerCount === 0 && ' (нужен хотя бы 1 игрок для старта)'}
        </div>
        <button
          type="button"
          disabled={playerCount === 0}
          onClick={onStartGame}
          className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-8 py-4 font-display text-lg font-black text-slate-950 shadow-2xl hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition animate-glow-gold"
        >
          <Play className="h-5 w-5 fill-slate-950" />
          Начать игру (Тур 1)
        </button>
      </div>
    </div>
  );
};
