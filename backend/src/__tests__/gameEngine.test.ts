import { describe, expect, it } from 'vitest';
import { GameEngine, CategoryQuestionPool } from '../engine/GameEngine';
import { ScoreService } from '../engine/ScoreService';

function createMockPools(count = 20, questionsPerCat = 6): CategoryQuestionPool[] {
  return Array.from({ length: count }, (_, cIdx) => ({
    id: `cat_${cIdx + 1}`,
    name: `Категория ${cIdx + 1}`,
    questions: Array.from({ length: questionsPerCat }, (_, qIdx) => ({
      id: `q_${cIdx + 1}_${qIdx + 1}`,
      categoryId: `cat_${cIdx + 1}`,
      categoryName: `Категория ${cIdx + 1}`,
      text: `Вопрос ${qIdx + 1} из категории ${cIdx + 1}`,
      answer: `Ответ ${cIdx + 1}-${qIdx + 1}`,
      value: (qIdx + 1) * 100,
      difficulty: Math.min(5, qIdx + 1),
      imageUrl: qIdx === 0 ? '/uploads/sample.webp' : null,
      explanation: 'Тестовое пояснение',
      roundHint: 1,
    })),
  }));
}

describe('GameEngine — полная игровая механика «СВОЯК»', () => {
  it('создает комнату, добавляет игроков и блокирует дубликаты имен', () => {
    const state = GameEngine.createInitialState('room-1', 'A7K92F');
    expect(state.code).toBe('A7K92F');
    expect(state.status).toBe('SETUP');

    GameEngine.addPlayer(state, 'p1', 'Алиса');
    GameEngine.addPlayer(state, 'p2', 'Боб');
    expect(state.players).toHaveLength(2);

    // Дубликат имени (независимо от регистра и пробелов)
    expect(() => GameEngine.addPlayer(state, 'p3', '  алиса ')).toThrow(/уже находится/);
  });

  it('предупреждает при нехватке вопросов в выбранной категории', () => {
    const state = GameEngine.createInitialState('room-2', 'B8M11X');
    GameEngine.addPlayer(state, 'p1', 'Иван');
    state.settings.rounds[0].categoryIds = ['cat_1'];
    state.settings.rounds[0].values = [100, 200, 300, 400, 500, 600];

    const smallPool = createMockPools(1, 3);
    expect(() => GameEngine.startGame(state, smallPool)).toThrow(/недостаточно вопросов/);
  });

  it('атомарно определяет только одного победителя при одновременных нажатиях', () => {
    const state = GameEngine.createInitialState('room-3', 'C9N22Y');
    GameEngine.addPlayer(state, 'p1', 'Игрок 1');
    GameEngine.addPlayer(state, 'p2', 'Игрок 2');
    GameEngine.addPlayer(state, 'p3', 'Игрок 3');

    state.settings.modifiers.spawnProbability = 0;
    state.settings.rounds[0].categoryIds = ['cat_1'];
    state.settings.rounds[0].values = [100, 200];

    GameEngine.startGame(state, createMockPools(1, 6), () => 0);
    const cellId = state.board[0].id;
    GameEngine.selectCell(state, cellId, 'HOST');

    // Имитируем почти одновременные нажатия трех игроков
    const r1 = GameEngine.buzz(state, 'p2');
    const r2 = GameEngine.buzz(state, 'p1');
    const r3 = GameEngine.buzz(state, 'p3');

    expect(r1.accepted).toBe(true);
    expect(r2.accepted).toBe(false);
    expect(r3.accepted).toBe(false);
    expect(state.activeQuestion?.buzzWinnerId).toBe('p2');
    expect(state.activeQuestion?.buzzerOpen).toBe(false);
  });

  it('начисляет и снимает баллы (включая отрицательный счет) и корректно передает ход', () => {
    const state = GameEngine.createInitialState('room-4', 'D1P33Z');
    GameEngine.addPlayer(state, 'p1', 'Алиса');
    GameEngine.addPlayer(state, 'p2', 'Боб');
    state.settings.modifiers.spawnProbability = 0;
    state.settings.rounds[0].categoryIds = ['cat_1'];
    state.settings.rounds[0].values = [100, 200, 300];

    GameEngine.startGame(state, createMockPools(1, 6), () => 0);
    expect(state.currentTurnPlayerId).toBe('p1');

    // Неправильный ответ -> -100 (отрицательный счет!) и переход хода к p2
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    GameEngine.judgeAnswer(state, 'WRONG');

    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(-100);
    expect(state.currentTurnPlayerId).toBe('p2');
    expect(state.board[0].used).toBe(true);

    // Правильный ответ -> +200 и ход остается у p2
    GameEngine.selectCell(state, state.board[1].id, 'HOST');
    GameEngine.buzz(state, 'p2');
    GameEngine.judgeAnswer(state, 'CORRECT');

    expect(state.players.find((p) => p.id === 'p2')?.score).toBe(200);
    expect(state.currentTurnPlayerId).toBe('p2');
  });

  it('не раскрывает правильные ответы и скрытые модификаторы игрокам и ТВ-экрану', () => {
    const state = GameEngine.createInitialState('room-5', 'E2Q44W');
    GameEngine.addPlayer(state, 'p1', 'Алиса');
    state.settings.modifiers.spawnProbability = 0;
    state.settings.rounds[0].categoryIds = ['cat_1'];
    state.settings.rounds[0].values = [100, 200];

    GameEngine.startGame(state, createMockPools(1, 6), () => 0);
    GameEngine.placeModifier(state, state.board[1].id, 'DOUBLE_POINTS');
    GameEngine.selectCell(state, state.board[0].id, 'HOST');

    const hostView = GameEngine.projectForRole(state, 'HOST');
    const playerView = GameEngine.projectForRole(state, 'PLAYER');
    const tvView = GameEngine.projectForRole(state, 'TV');

    expect(hostView.activeQuestion?.answer).toBe('Ответ 1-1');
    expect(playerView.activeQuestion?.answer).toBeUndefined();
    expect(tvView.activeQuestion?.answer).toBeUndefined();
    expect(playerView.activeQuestion?.question.imageUrl).toBe('/uploads/sample.webp');
    expect(hostView.board[1].isModifier).toBe(true);
    expect(playerView.board[1].isModifier).toBe(false);
    expect(tvView.board[1].isModifier).toBe(false);

    // После revealAnswer ответ становится виден на ТВ
    GameEngine.revealAnswer(state);
    expect(GameEngine.projectForRole(state, 'TV').activeQuestion?.answer).toBe('Ответ 1-1');
  });

  it('защищает выбор ячейки от игрока не в свой ход и поддерживает восстановление/отмену', () => {
    const state = GameEngine.createInitialState('room-6', 'F3R55V');
    GameEngine.addPlayer(state, 'p1', 'Алиса');
    GameEngine.addPlayer(state, 'p2', 'Боб');
    state.settings.modifiers.spawnProbability = 0;
    state.settings.rounds[0].categoryIds = ['cat_1'];
    state.settings.rounds[0].values = [100, 200];

    GameEngine.startGame(state, createMockPools(1, 6), () => 0);
    expect(state.currentTurnPlayerId).toBe('p1');

    expect(() => GameEngine.selectCell(state, state.board[0].id, 'PLAYER', 'p2')).toThrow(/не ваш ход/);
    expect(() => GameEngine.selectCell(state, state.board[0].id, 'TV')).toThrow(/Нет прав/);

    GameEngine.selectCell(state, state.board[0].id, 'PLAYER', 'p1');
    GameEngine.buzz(state, 'p1');
    GameEngine.judgeAnswer(state, 'CORRECT');
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(100);

    // Отмена последнего действия откатывает счет
    GameEngine.undo(state);
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(0);

    // Восстановление ячейки
    GameEngine.judgeAnswer(state, 'SKIP');
    expect(state.board[0].used).toBe(true);
    GameEngine.restoreCell(state, state.board[0].id);
    expect(state.board[0].used).toBe(false);
  });

  it('проходит все 3 тура с сохранением счета, авто-завершением и обработкой ничьей', () => {
    const pools = createMockPools(5, 6);
    const state = GameEngine.createInitialState('room-7', 'G4S66U');
    GameEngine.addPlayer(state, 'p1', 'Алиса');
    GameEngine.addPlayer(state, 'p2', 'Боб');
    state.settings.modifiers.spawnProbability = 0;

    state.settings.rounds[0] = { roundNumber: 1, categoryIds: ['cat_1'], values: [100], maxCategories: 5 };
    state.settings.rounds[1] = { roundNumber: 2, categoryIds: ['cat_2'], values: [200], maxCategories: 7 };
    state.settings.rounds[2] = { roundNumber: 3, categoryIds: ['cat_3'], values: [300], maxCategories: 8 };

    // Тур 1
    GameEngine.startGame(state, pools, () => 0);
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    GameEngine.judgeAnswer(state, 'CORRECT'); // p1 = 100
    expect(state.status).toBe('ROUND_END');

    // Тур 2
    GameEngine.startNextRound(state, pools, () => 0);
    expect(state.currentRound).toBe(2);
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(100);
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    GameEngine.judgeAnswer(state, 'CORRECT'); // p1 = 300
    expect(state.status).toBe('ROUND_END');

    // Тур 3 -> Боб берет 300 -> Ничья 300:300 и авто-завершение игры
    GameEngine.startNextRound(state, pools, () => 0);
    expect(state.currentRound).toBe(3);
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p2');
    GameEngine.judgeAnswer(state, 'CORRECT'); // p2 = 300

    expect(state.status).toBe('FINISHED');
    const standings = ScoreService.computeStandings(state.players);
    expect(standings[0].isWinner).toBe(true);
    expect(standings[1].isWinner).toBe(true);
    expect(standings[0].isTie).toBe(true);
    expect(standings[0].rank).toBe(1);
    expect(standings[1].rank).toBe(1);
  });

  it('продолжает игру без зависания при отключении игрока', () => {
    const state = GameEngine.createInitialState('room-8', 'H5T77R');
    GameEngine.addPlayer(state, 'p1', 'Алиса');
    GameEngine.addPlayer(state, 'p2', 'Боб');
    GameEngine.addPlayer(state, 'p3', 'Виктор');
    state.settings.modifiers.spawnProbability = 0;
    state.settings.rounds[0] = { roundNumber: 1, categoryIds: ['cat_1'], values: [100, 200], maxCategories: 5 };

    GameEngine.startGame(state, createMockPools(1, 6), () => 0);
    expect(state.currentTurnPlayerId).toBe('p1');

    // Боб отключился
    GameEngine.setPlayerConnected(state, 'p2', false);

    // Алиса ошибается -> ход должен перескочить через отключенного Боба к Виктору
    GameEngine.selectCell(state, state.board[0].id, 'HOST');
    GameEngine.buzz(state, 'p1');
    GameEngine.judgeAnswer(state, 'WRONG');
    expect(state.currentTurnPlayerId).toBe('p3');
  });
});
