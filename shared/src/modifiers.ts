import { ModifierDefinition, ModifierType, RoundConfig, RoomSettings } from './types';

export const MODIFIER_CATALOG: Record<ModifierType, ModifierDefinition> = {
  FLIP_SCORE: {
    type: 'FLIP_SCORE',
    name: 'Переверни счет',
    description: 'Меняет знак текущего счета игрока на противоположный.',
    rules: 'Если у игрока 1000 баллов, становится -1000. Если -500 — становится +500.',
    icon: '🔄',
    color: 'from-fuchsia-600 to-purple-700',
    requiresTarget: false,
    isImmediate: true,
  },
  PASS_TURN: {
    type: 'PASS_TURN',
    name: 'Передай другому',
    description: 'Выбранный участник получает приоритетное право ответа на следующий вопрос.',
    rules: 'Игрок выбирает другого участника. На следующем вопросе этот участник отвечает первым по правилу приоритета.',
    icon: '🎯',
    color: 'from-cyan-500 to-blue-700',
    requiresTarget: true,
    isImmediate: false,
  },
  DOUBLE_POINTS: {
    type: 'DOUBLE_POINTS',
    name: 'Удвоение',
    description: 'Следующее начисление или списание баллов умножается на два.',
    rules: 'Активируется на следующем ответе игрока: правильный ответ принесет x2, неправильный снимет x2.',
    icon: '⚡',
    color: 'from-amber-500 to-orange-600',
    requiresTarget: false,
    isImmediate: false,
  },
  SWAP_SCORES: {
    type: 'SWAP_SCORES',
    name: 'Обмен счетами',
    description: 'Игрок обменивается текущими баллами с выбранным участником.',
    rules: 'Выберите любого другого игрока — ваши счета мгновенно поменяются местами.',
    icon: '🔀',
    color: 'from-indigo-500 to-violet-700',
    requiresTarget: true,
    isImmediate: true,
  },
  STEAL_POINTS: {
    type: 'STEAL_POINTS',
    name: 'Кража баллов',
    description: 'Забирает фиксированное количество баллов у выбранного соперника.',
    rules: 'У выбранного участника списывается заданная сумма баллов и начисляется владельцу модификатора.',
    icon: '💰',
    color: 'from-emerald-500 to-teal-700',
    requiresTarget: true,
    isImmediate: true,
  },
  BANKRUPT: {
    type: 'BANKRUPT',
    name: 'Банкрот',
    description: 'Счет игрока немедленно обнуляется.',
    rules: 'Все баллы игрока сбрасываются до 0 (включая отрицательный счет).',
    icon: '💥',
    color: 'from-red-600 to-rose-800',
    requiresTarget: false,
    isImmediate: true,
  },
  EXTRA_TURN: {
    type: 'EXTRA_TURN',
    name: 'Дополнительный ход',
    description: 'Игрок получает право выбрать дополнительный вопрос вне очереди.',
    rules: 'После текущего розыгрыша ход передается владельцу модификатора.',
    icon: '⭐',
    color: 'from-yellow-400 to-amber-600',
    requiresTarget: false,
    isImmediate: false,
  },
  SHIELD: {
    type: 'SHIELD',
    name: 'Защита',
    description: 'Следующее снятие баллов с игрока не применяется.',
    rules: 'При следующем неправильном ответе баллы не списываются, а щит расходуется.',
    icon: '🛡️',
    color: 'from-sky-500 to-indigo-600',
    requiresTarget: false,
    isImmediate: false,
  },
};

export const ALL_MODIFIER_TYPES: ModifierType[] = Object.keys(MODIFIER_CATALOG) as ModifierType[];

export const DEFAULT_ROUNDS: RoundConfig[] = [
  {
    roundNumber: 1,
    categoryIds: [],
    values: [100, 200, 300, 400, 500, 600],
    maxCategories: 5,
  },
  {
    roundNumber: 2,
    categoryIds: [],
    values: [200, 400, 600, 800, 1000],
    maxCategories: 5,
  },
  {
    roundNumber: 3,
    categoryIds: [],
    values: [300, 600, 900, 1200, 1500, 1800],
    maxCategories: 5,
  },
];

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  reopenBuzzerOnWrong: false,
  allowPlayerCellSelect: true,
  modifiers: {
    enabledTypes: [...ALL_MODIFIER_TYPES],
    spawnProbability: 10,
    stealAmount: 300,
  },
  rounds: DEFAULT_ROUNDS,
};
