import { describe, expect, it } from 'vitest';
import { GameEngine, CategoryQuestionPool } from '../engine/GameEngine';
import { ModifierType } from '@svoyak/shared';

function setupTwoPlayerGame(modifierType: ModifierType) {
  const pools: CategoryQuestionPool[] = [
    {
      id: 'cat_1',
      name: 'Наука',
      questions: [100, 200, 300].map((v, i) => ({
        id: `q_${i}`,
        categoryId: 'cat_1',
        categoryName: 'Наука',
        text: `Вопрос за ${v}`,
        answer: `Ответ ${v}`,
        value: v,
        difficulty: i + 1,
        imageUrl: null,
        explanation: null,
        roundHint: 1,
      })),
    },
  ];

  const state = GameEngine.createInitialState('mod-room', 'MOD123');
  GameEngine.addPlayer(state, 'p1', 'Алиса');
  GameEngine.addPlayer(state, 'p2', 'Боб');
  state.players[0].score = 500;
  state.players[1].score = 1000;
  state.settings.modifiers.spawnProbability = 0;
  state.settings.modifiers.stealAmount = 300;
  state.settings.rounds[0] = {
    roundNumber: 1,
    categoryIds: ['cat_1'],
    values: [100, 200, 300],
    maxCategories: 5,
  };

  GameEngine.startGame(state, pools, () => 0);
  GameEngine.placeModifier(state, state.board[0].id, modifierType);
  return state;
}

describe('ModifierService — все 8 типов модификаторов', () => {
  it('1. FLIP_SCORE переворачивает знак счета (500 -> -500)', () => {
    const state = setupTwoPlayerGame('FLIP_SCORE');
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(-500);
  });

  it('2. PASS_TURN передает приоритетное право ответа на следующий вопрос', () => {
    const state = setupTwoPlayerGame('PASS_TURN');
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    expect(state.activeModifier?.awaitingTarget).toBe(true);

    GameEngine.selectModifierTarget(state, 'p2', 'PLAYER', 'p1');
    expect(state.nextPriorityPlayerId).toBe('p2');
    GameEngine.closeModifier(state);

    // Открываем следующий вопрос — Боб сразу получает приоритетное право ответа
    GameEngine.selectCell(state, state.board[1].id, 'HOST');
    expect(state.activeQuestion?.priorityPlayerId).toBe('p2');
    expect(state.activeQuestion?.buzzWinnerId).toBe('p2');
    expect(state.activeQuestion?.buzzerOpen).toBe(false);
  });

  it('3. DOUBLE_POINTS удваивает следующий выигрыш или проигрыш', () => {
    const state = setupTwoPlayerGame('DOUBLE_POINTS');
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    expect(state.players.find((p) => p.id === 'p1')?.buffs.doubleNext).toBe(true);
    GameEngine.closeModifier(state);

    GameEngine.selectCell(state, state.board[1].id, 'HOST'); // 200
    GameEngine.buzz(state, 'p1');
    GameEngine.judgeAnswer(state, 'CORRECT');
    // Было 500 + (200 * 2) = 900
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(900);
    expect(state.players.find((p) => p.id === 'p1')?.buffs.doubleNext).toBe(false);
  });

  it('4. SWAP_SCORES меняет счета двух игроков местами', () => {
    const state = setupTwoPlayerGame('SWAP_SCORES');
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    GameEngine.selectModifierTarget(state, 'p2', 'PLAYER', 'p1');

    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(1000);
    expect(state.players.find((p) => p.id === 'p2')?.score).toBe(500);
  });

  it('5. STEAL_POINTS забирает заданное количество баллов у соперника', () => {
    const state = setupTwoPlayerGame('STEAL_POINTS');
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    GameEngine.selectModifierTarget(state, 'p2', 'PLAYER', 'p1');

    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(800);
    expect(state.players.find((p) => p.id === 'p2')?.score).toBe(700);
  });

  it('6. BANKRUPT обнуляет счет игрока', () => {
    const state = setupTwoPlayerGame('BANKRUPT');
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(0);
  });

  it('7. EXTRA_TURN передает ход обладателю модификатора', () => {
    const state = setupTwoPlayerGame('EXTRA_TURN');
    expect(state.currentTurnPlayerId).toBe('p1');
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p2');
    expect(state.currentTurnPlayerId).toBe('p2');
    expect(state.players.find((p) => p.id === 'p2')?.buffs.extraTurns).toBe(1);
  });

  it('8. SHIELD защищает от следующего списания баллов при неправильном ответе', () => {
    const state = setupTwoPlayerGame('SHIELD');
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    expect(state.players.find((p) => p.id === 'p1')?.buffs.shieldActive).toBe(true);
    GameEngine.closeModifier(state);

    GameEngine.selectCell(state, state.board[1].id, 'HOST'); // 200
    GameEngine.buzz(state, 'p1');
    GameEngine.judgeAnswer(state, 'WRONG');
    // Счет не уменьшился, щит израсходован
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(500);
    expect(state.players.find((p) => p.id === 'p1')?.buffs.shieldActive).toBe(false);
  });
});
