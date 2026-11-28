import crypto from 'crypto';
import {
  ActiveModifierState,
  ActiveQuestionState,
  BoardCell,
  DEFAULT_ROOM_SETTINGS,
  GameEventLog,
  MODIFIER_CATALOG,
  ModifierType,
  ParticipantRole,
  PlayerState,
  QuestionWithAnswer,
  RoomSettings,
  RoomStateSnapshot,
  RoomStatus,
  SoundEffectType,
} from '@svoyak/shared';
import { ModifierService } from './ModifierService';
import { ScoreService } from './ScoreService';

export interface UndoFrame {
  status: RoomStatus;
  currentRound: number;
  currentTurnPlayerId: string | null;
  nextPriorityPlayerId: string | null;
  players: PlayerState[];
  board: BoardCell[];
  activeQuestion: ActiveQuestionState | null;
  activeModifier: ActiveModifierState | null;
}

export interface RoomEngineData {
  roomId: string;
  code: string;
  status: RoomStatus;
  currentRound: number;
  settings: RoomSettings;
  players: PlayerState[];
  currentTurnPlayerId: string | null;
  nextPriorityPlayerId: string | null;
  board: BoardCell[];
  boardCategories: { id: string; name: string; description?: string | null }[];
  boardValues: number[];
  /** Карта cellId -> QuestionWithAnswer (хранится на сервере, не отдается игрокам заранее) */
  cellQuestions: Record<string, QuestionWithAnswer>;
  activeQuestion: ActiveQuestionState | null;
  activeModifier: ActiveModifierState | null;
  history: GameEventLog[];
  undoStack: UndoFrame[];
  soundCue: { id: string; effect: SoundEffectType } | null;
}

export interface CategoryQuestionPool {
  id: string;
  name: string;
  description?: string | null;
  questions: QuestionWithAnswer[];
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val));
}

function makeId(): string {
  return crypto.randomBytes(8).toString('hex');
}

export class GameEngine {
  static createInitialState(roomId: string, code: string): RoomEngineData {
    const state: RoomEngineData = {
      roomId,
      code,
      status: 'SETUP',
      currentRound: 1,
      settings: deepClone(DEFAULT_ROOM_SETTINGS),
      players: [],
      currentTurnPlayerId: null,
      nextPriorityPlayerId: null,
      board: [],
      boardCategories: [],
      boardValues: [],
      cellQuestions: {},
      activeQuestion: null,
      activeModifier: null,
      history: [],
      undoStack: [],
      soundCue: null,
    };

    this.pushEvent(state, 'ROOM_CREATED', `Создана игровая комната ${code}`);
    return state;
  }

  static pushEvent(
    state: RoomEngineData,
    type: GameEventLog['type'],
    message: string,
    extra?: { playerId?: string | null; playerName?: string | null; delta?: number | null }
  ): GameEventLog {
    const entry: GameEventLog = {
      id: makeId(),
      type,
      message,
      playerId: extra?.playerId ?? null,
      playerName: extra?.playerName ?? null,
      delta: extra?.delta ?? null,
      roundNumber: state.currentRound,
      createdAt: new Date().toISOString(),
    };
    state.history.unshift(entry);
    if (state.history.length > 300) {
      state.history = state.history.slice(0, 300);
    }
    return entry;
  }

  static setSoundCue(state: RoomEngineData, effect: SoundEffectType): void {
    state.soundCue = { id: makeId(), effect };
  }

  private static saveUndoFrame(state: RoomEngineData): void {
    const frame: UndoFrame = {
      status: state.status,
      currentRound: state.currentRound,
      currentTurnPlayerId: state.currentTurnPlayerId,
      nextPriorityPlayerId: state.nextPriorityPlayerId,
      players: deepClone(state.players),
      board: deepClone(state.board),
      activeQuestion: deepClone(state.activeQuestion),
      activeModifier: deepClone(state.activeModifier),
    };
    state.undoStack.push(frame);
    if (state.undoStack.length > 30) {
      state.undoStack.shift();
    }
  }

  static addPlayer(
    state: RoomEngineData,
    id: string,
    name: string
  ): PlayerState {
    const normalized = name.trim().toLowerCase();
    const duplicate = state.players.find((p) => p.name.trim().toLowerCase() === normalized);
    if (duplicate) {
      throw new Error(`Игрок с именем «${name}» уже находится в этой комнате`);
    }

    const maxOrder = state.players.reduce((m, p) => Math.max(m, p.turnOrder), -1);
    const player: PlayerState = {
      id,
      name: name.trim(),
      score: 0,
      lastDelta: null,
      connected: true,
      turnOrder: maxOrder + 1,
      buffs: {
        doubleNext: false,
        shieldActive: false,
        extraTurns: 0,
      },
    };
    state.players.push(player);
    this.pushEvent(state, 'PLAYER_JOINED', `Игрок ${player.name} присоединился к комнате`, {
      playerId: player.id,
      playerName: player.name,
    });
    return player;
  }

  static setPlayerConnected(
    state: RoomEngineData,
    playerId: string,
    connected: boolean
  ): void {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return;
    player.connected = connected;
  }

  static kickPlayer(state: RoomEngineData, playerId: string): PlayerState {
    const idx = state.players.findIndex((p) => p.id === playerId);
    if (idx === -1) {
      throw new Error('Игрок не найден');
    }
    const [removed] = state.players.splice(idx, 1);

    if (state.currentTurnPlayerId === playerId) {
      state.currentTurnPlayerId = this.findNextTurnPlayer(state, playerId);
    }
    if (state.nextPriorityPlayerId === playerId) {
      state.nextPriorityPlayerId = null;
    }
    if (state.activeQuestion?.buzzWinnerId === playerId) {
      state.activeQuestion.buzzWinnerId = null;
      state.activeQuestion.buzzWinnerName = null;
      state.activeQuestion.buzzerOpen = true;
    }
    if (state.activeModifier?.winnerId === playerId && !state.activeModifier.resolved) {
      state.activeModifier = null;
    }

    this.pushEvent(state, 'PLAYER_KICKED', `Ведущий удалил игрока ${removed.name}`, {
      playerId: removed.id,
      playerName: removed.name,
    });
    return removed;
  }

  static updateSettings(state: RoomEngineData, settings: RoomSettings): void {
    if (state.status !== 'SETUP' && state.status !== 'ROUND_END') {
      // Allow live settings changes for non-board options (like reopenBuzzerOnWrong, allowPlayerCellSelect, modifiers)
      state.settings.reopenBuzzerOnWrong = settings.reopenBuzzerOnWrong;
      state.settings.allowPlayerCellSelect = settings.allowPlayerCellSelect;
      state.settings.modifiers = deepClone(settings.modifiers);
      return;
    }
    state.settings = deepClone(settings);
  }

  /**
   * Валидирует и собирает игровое поле для указанного тура.
   * Если в категории не хватает вопросов, выбрасывает понятное предупреждение.
   */
  static buildRoundBoard(
    state: RoomEngineData,
    roundNumber: number,
    pools: CategoryQuestionPool[],
    rng: () => number = Math.random
  ): void {
    const roundCfg = state.settings.rounds.find((r) => r.roundNumber === roundNumber);
    if (!roundCfg) {
      throw new Error(`Настройки для тура ${roundNumber} не найдены`);
    }
    if (roundCfg.categoryIds.length === 0) {
      throw new Error(`Выберите хотя бы одну категорию для тура ${roundNumber}`);
    }

    const values = [...roundCfg.values].sort((a, b) => a - b);
    const poolMap = new Map(pools.map((p) => [p.id, p]));

    const missingWarnings: string[] = [];
    const selectedPools: CategoryQuestionPool[] = [];

    for (const catId of roundCfg.categoryIds) {
      const pool = poolMap.get(catId);
      if (!pool) {
        missingWarnings.push(`Категория (${catId}) не найдена в библиотеке`);
        continue;
      }
      if (pool.questions.length < values.length) {
        missingWarnings.push(
          `В категории «${pool.name}» недостаточно вопросов: есть ${pool.questions.length}, требуется минимум ${values.length}`
        );
      }
      selectedPools.push(pool);
    }

    if (missingWarnings.length > 0) {
      throw new Error(missingWarnings.join('; '));
    }

    const board: BoardCell[] = [];
    const cellQuestions: Record<string, QuestionWithAnswer> = {};
    const enabledModifiers = state.settings.modifiers.enabledTypes;
    const prob = Math.max(0, Math.min(50, state.settings.modifiers.spawnProbability)) / 100;

    selectedPools.forEach((pool, rowIdx) => {
      // Сортируем вопросы по сложности и номиналу, чтобы сложные соответствовали большим номиналам
      const sortedQuestions = [...pool.questions].sort((a, b) => {
        if (a.difficulty !== b.difficulty) return a.difficulty - b.difficulty;
        return a.value - b.value;
      });

      values.forEach((val, colIdx) => {
        const question = sortedQuestions[colIdx];
        const cellId = `r${roundNumber}_c${rowIdx}_${colIdx}`;

        const shouldSpawnModifier =
          enabledModifiers.length > 0 && prob > 0 && rng() < prob;
        const modifierType: ModifierType | null = shouldSpawnModifier
          ? enabledModifiers[Math.floor(rng() * enabledModifiers.length)]
          : null;

        const cell: BoardCell = {
          id: cellId,
          row: rowIdx,
          col: colIdx,
          categoryId: pool.id,
          categoryName: pool.name,
          value: val,
          used: false,
          isModifier: modifierType !== null,
          modifierType,
          questionId: question.id,
        };

        board.push(cell);
        cellQuestions[cellId] = {
          ...question,
          value: val, // Номинал соответствует текущей сетке тура
          categoryName: pool.name,
        };
      });
    });

    state.currentRound = roundNumber;
    state.board = board;
    state.boardCategories = selectedPools.map((p) => ({ id: p.id, name: p.name, description: p.description ?? null }));
    state.boardValues = values;
    state.cellQuestions = cellQuestions;
    state.activeQuestion = null;
    state.activeModifier = null;
  }

  static startGame(
    state: RoomEngineData,
    pools: CategoryQuestionPool[],
    rng: () => number = Math.random
  ): void {
    if (state.status !== 'SETUP') {
      throw new Error('Игра уже запущена');
    }
    if (state.players.length === 0) {
      throw new Error('Для начала игры нужен хотя бы один подключенный игрок');
    }

    // Стабильный порядок ходов
    state.players.forEach((p, idx) => {
      p.turnOrder = idx;
    });

    this.buildRoundBoard(state, 1, pools, rng);

    // Случайный выбор первого игрока
    const activePlayers = state.players.filter((p) => p.connected);
    const candidates = activePlayers.length > 0 ? activePlayers : state.players;
    const starter = candidates[Math.floor(rng() * candidates.length)];
    state.currentTurnPlayerId = starter.id;
    state.status = 'PLAYING';
    state.undoStack = [];

    this.pushEvent(
      state,
      'GAME_STARTED',
      `Игра началась! Тур 1. Право первого выбора получает ${starter.name}`,
      { playerId: starter.id, playerName: starter.name }
    );
    this.setSoundCue(state, 'roundTransition');
  }

  static startNextRound(
    state: RoomEngineData,
    pools: CategoryQuestionPool[],
    rng: () => number = Math.random
  ): void {
    if (state.status !== 'ROUND_END') {
      throw new Error('Следующий тур можно начать только после завершения текущего');
    }
    const nextRound = state.currentRound + 1;
    if (nextRound > 3) {
      this.finishGame(state);
      return;
    }

    this.buildRoundBoard(state, nextRound, pools, rng);
    state.currentTurnPlayerId = this.findNextTurnPlayer(state, state.currentTurnPlayerId);
    state.status = 'PLAYING';

    const turnPlayer = state.players.find((p) => p.id === state.currentTurnPlayerId);
    this.pushEvent(
      state,
      'ROUND_STARTED',
      `Начался Тур ${nextRound}! Выбирает ${turnPlayer?.name ?? 'ведущий'}`,
      { playerId: turnPlayer?.id, playerName: turnPlayer?.name }
    );
    this.setSoundCue(state, 'roundTransition');
  }

  static selectCell(
    state: RoomEngineData,
    cellId: string,
    actorRole: ParticipantRole,
    actorPlayerId?: string
  ): void {
    if (state.status !== 'PLAYING') {
      throw new Error('Сейчас нельзя выбрать ячейку (игра не активна или на паузе)');
    }
    if (state.activeQuestion || state.activeModifier) {
      throw new Error('Сначала завершите текущий вопрос или модификатор');
    }

    if (actorRole === 'PLAYER') {
      if (!state.settings.allowPlayerCellSelect) {
        throw new Error('Выбирать ячейки в этой комнате может только ведущий');
      }
      if (!actorPlayerId || actorPlayerId !== state.currentTurnPlayerId) {
        throw new Error('Сейчас не ваш ход для выбора вопроса');
      }
    } else if (actorRole !== 'HOST') {
      throw new Error('Нет прав для выбора ячейки');
    }

    const cell = state.board.find((c) => c.id === cellId);
    if (!cell) {
      throw new Error('Ячейка не найдена');
    }
    if (cell.used) {
      throw new Error('Эта ячейка уже была разыграна');
    }

    this.saveUndoFrame(state);
    cell.used = true;

    // Если в ячейке модификатор
    if (cell.isModifier && cell.modifierType) {
      const def = MODIFIER_CATALOG[cell.modifierType];
      state.activeModifier = {
        cellId: cell.id,
        modifierType: cell.modifierType,
        buzzerOpen: true,
        winnerId: null,
        winnerName: null,
        awaitingTarget: false,
        resolved: false,
        summary: null,
      };
      this.pushEvent(
        state,
        'CELL_OPENED',
        `Открыт секретный модификатор! (${cell.categoryName}, ${cell.value})`
      );
      this.setSoundCue(state, 'modifierReveal');
      return;
    }

    const question = state.cellQuestions[cell.id];
    if (!question) {
      throw new Error('Вопрос для данной ячейки не найден');
    }

    // Проверка правила приоритета из модификатора PASS_TURN
    let priorityPlayer: PlayerState | undefined;
    if (state.nextPriorityPlayerId) {
      priorityPlayer = state.players.find((p) => p.id === state.nextPriorityPlayerId);
      state.nextPriorityPlayerId = null;
    }

    state.activeQuestion = {
      cellId: cell.id,
      question: {
        id: question.id,
        categoryId: question.categoryId,
        categoryName: question.categoryName,
        text: question.text,
        value: cell.value,
        difficulty: question.difficulty,
        imageUrl: question.imageUrl,
        roundHint: question.roundHint,
      },
      answer: question.answer,
      explanation: question.explanation,
      answerRevealed: false,
      // Если активен приоритет PASS_TURN — этот игрок сразу получает право ответа без гонки кнопок
      buzzerOpen: !priorityPlayer,
      buzzWinnerId: priorityPlayer ? priorityPlayer.id : null,
      buzzWinnerName: priorityPlayer ? priorityPlayer.name : null,
      priorityPlayerId: priorityPlayer ? priorityPlayer.id : null,
      priorityPlayerName: priorityPlayer ? priorityPlayer.name : null,
      attemptedPlayerIds: [],
      openedAt: Date.now(),
    };

    const msg = priorityPlayer
      ? `Открыт вопрос: ${cell.categoryName} за ${cell.value}. Приоритетное право ответа у ${priorityPlayer.name}!`
      : `Открыт вопрос: ${cell.categoryName} за ${cell.value}`;

    this.pushEvent(state, 'CELL_OPENED', msg, {
      playerId: priorityPlayer?.id,
      playerName: priorityPlayer?.name,
    });
    this.setSoundCue(state, 'questionOpen');
  }

  /**
   * АТОМАРНАЯ СЕРВЕРНАЯ ОБРАБОТКА НАЖАТИЯ КНОПКИ.
   * Не использует клиентские метки времени. Только порядок обработки на сервере.
   */
  static buzz(
    state: RoomEngineData,
    playerId: string
  ): { accepted: boolean; winnerName?: string; reason?: string } {
    if (state.status !== 'PLAYING') {
      return { accepted: false, reason: 'Игра не активна' };
    }

    const player = state.players.find((p) => p.id === playerId);
    if (!player) {
      return { accepted: false, reason: 'Игрок не найден в комнате' };
    }

    // Сценарий 1: Активен модификатор
    if (state.activeModifier) {
      if (!state.activeModifier.buzzerOpen || state.activeModifier.winnerId !== null) {
        return {
          accepted: false,
          winnerName: state.activeModifier.winnerName ?? undefined,
          reason: 'Модификатор уже забран другим игроком',
        };
      }

      // Атомарный захват
      state.activeModifier.buzzerOpen = false;
      state.activeModifier.winnerId = player.id;
      state.activeModifier.winnerName = player.name;

      const def = ModifierService.getDefinition(state.activeModifier.modifierType!);
      this.pushEvent(
        state,
        'MODIFIER_WON',
        `${player.name} первым(ой) нажал(а) кнопку и получил(а) модификатор «${def.name}»`,
        { playerId: player.id, playerName: player.name }
      );
      this.setSoundCue(state, 'buzzWin');

      const otherPlayers = state.players.filter((p) => p.id !== player.id);
      if (def.requiresTarget && otherPlayers.length > 0) {
        state.activeModifier.awaitingTarget = true;
      } else if (def.requiresTarget && otherPlayers.length === 0) {
        state.activeModifier.resolved = true;
        state.activeModifier.summary = `Модификатор «${def.name}» не применен: в комнате нет других игроков.`;
      } else {
        this.applyModifierInternal(state, player, undefined);
      }

      return { accepted: true, winnerName: player.name };
    }

    // Сценарий 2: Активен обычный вопрос
    if (!state.activeQuestion) {
      return { accepted: false, reason: 'Нет активного вопроса' };
    }

    if (!state.activeQuestion.buzzerOpen || state.activeQuestion.buzzWinnerId !== null) {
      return {
        accepted: false,
        winnerName: state.activeQuestion.buzzWinnerName ?? undefined,
        reason: 'Право ответа уже занято',
      };
    }

    if (state.activeQuestion.attemptedPlayerIds.includes(player.id)) {
      return {
        accepted: false,
        reason: 'Вы уже отвечали на этот вопрос',
      };
    }

    // Атомарный захват права ответа
    state.activeQuestion.buzzerOpen = false;
    state.activeQuestion.buzzWinnerId = player.id;
    state.activeQuestion.buzzWinnerName = player.name;

    this.pushEvent(state, 'BUZZ_WON', `${player.name} первым(ой) нажал(а) кнопку!`, {
      playerId: player.id,
      playerName: player.name,
    });
    this.setSoundCue(state, 'buzzWin');

    return { accepted: true, winnerName: player.name };
  }

  static selectModifierTarget(
    state: RoomEngineData,
    targetPlayerId: string,
    actorRole: ParticipantRole,
    actorPlayerId?: string
  ): void {
    if (!state.activeModifier || !state.activeModifier.awaitingTarget) {
      throw new Error('Сейчас не требуется выбор цели для модификатора');
    }

    if (actorRole === 'PLAYER' && actorPlayerId !== state.activeModifier.winnerId) {
      throw new Error('Выбирать цель может только обладатель модификатора или ведущий');
    }

    const winner = state.players.find((p) => p.id === state.activeModifier!.winnerId);
    const target = state.players.find((p) => p.id === targetPlayerId);
    if (!winner || !target) {
      throw new Error('Игрок не найден');
    }
    if (winner.id === target.id) {
      throw new Error('Нельзя выбрать самого себя');
    }

    this.saveUndoFrame(state);
    this.applyModifierInternal(state, winner, target);
  }

  private static applyModifierInternal(
    state: RoomEngineData,
    winner: PlayerState,
    target?: PlayerState
  ): void {
    if (!state.activeModifier) return;
    const type = state.activeModifier.modifierType!;
    const result = ModifierService.execute(type, {
      winner,
      target,
      allPlayers: state.players,
      stealAmount: state.settings.modifiers.stealAmount,
      setNextPriorityPlayer: (pid) => {
        state.nextPriorityPlayerId = pid;
      },
      setCurrentTurnPlayer: (pid) => {
        state.currentTurnPlayerId = pid;
      },
    });

    state.activeModifier.awaitingTarget = false;
    state.activeModifier.resolved = true;
    state.activeModifier.summary = result.summary;

    const mainAffected = result.affectedPlayers[0];
    this.pushEvent(state, 'MODIFIER_APPLIED', result.summary, {
      playerId: mainAffected?.playerId ?? winner.id,
      playerName: mainAffected?.playerName ?? winner.name,
      delta: mainAffected?.delta ?? null,
    });
  }

  static closeModifier(state: RoomEngineData): void {
    if (!state.activeModifier) return;
    state.activeModifier = null;
    this.checkRoundCompletion(state);
  }

  static revealAnswer(state: RoomEngineData): void {
    if (!state.activeQuestion) {
      throw new Error('Нет активного вопроса');
    }
    state.activeQuestion.answerRevealed = true;
  }

  static reopenBuzzer(state: RoomEngineData): void {
    if (!state.activeQuestion) {
      throw new Error('Нет активного вопроса');
    }
    state.activeQuestion.buzzWinnerId = null;
    state.activeQuestion.buzzWinnerName = null;
    state.activeQuestion.buzzerOpen = true;
  }

  static judgeAnswer(
    state: RoomEngineData,
    verdict: 'CORRECT' | 'WRONG' | 'SKIP',
    customDelta?: number,
    reopenBuzzerOverride?: boolean
  ): void {
    if (!state.activeQuestion) {
      throw new Error('Нет активного вопроса для оценки');
    }

    this.saveUndoFrame(state);

    const q = state.activeQuestion;

    if (verdict === 'SKIP') {
      this.pushEvent(
        state,
        'QUESTION_SKIPPED',
        `Вопрос пропущен (${q.question.categoryName}, ${q.question.value})`
      );
      state.activeQuestion = null;
      this.advanceTurnIfNeeded(state, null, false);
      this.checkRoundCompletion(state);
      return;
    }

    if (!q.buzzWinnerId) {
      throw new Error('Ни один игрок еще не получил право ответа');
    }

    const player = state.players.find((p) => p.id === q.buzzWinnerId);
    if (!player) {
      throw new Error('Отвечающий игрок не найден');
    }

    if (verdict === 'CORRECT') {
      const outcome = ScoreService.computeAnswerOutcome(
        player,
        q.question.value,
        true,
        customDelta
      );
      player.score = outcome.newScore;
      player.lastDelta = outcome.delta;
      if (outcome.usedDouble) player.buffs.doubleNext = false;

      const suffix = outcome.usedDouble ? ' (сработало Удвоение x2!)' : '';
      this.pushEvent(
        state,
        'ANSWER_CORRECT',
        `${player.name} ответил(а) правильно (+${outcome.delta})${suffix}`,
        { playerId: player.id, playerName: player.name, delta: outcome.delta }
      );
      this.setSoundCue(state, 'correct');

      // Победитель продолжает выбирать вопросы (если нет доп. хода у кого-то другого)
      state.currentTurnPlayerId = player.id;
      if (player.buffs.extraTurns > 0) {
        player.buffs.extraTurns -= 1;
      }

      state.activeQuestion = null;
      this.checkRoundCompletion(state);
      return;
    }

    // WRONG
    const outcome = ScoreService.computeAnswerOutcome(
      player,
      q.question.value,
      false,
      customDelta
    );
    player.score = outcome.newScore;
    player.lastDelta = outcome.delta;
    if (outcome.usedDouble) player.buffs.doubleNext = false;
    if (outcome.usedShield) player.buffs.shieldActive = false;

    const noteParts: string[] = [];
    if (outcome.usedShield) noteParts.push('сработала Защита — баллы не списаны');
    if (outcome.usedDouble && !outcome.usedShield) noteParts.push('Удвоение x2');
    const note = noteParts.length > 0 ? ` (${noteParts.join(', ')})` : '';

    this.pushEvent(
      state,
      'ANSWER_WRONG',
      `${player.name} ответил(а) неправильно (${outcome.delta})${note}`,
      { playerId: player.id, playerName: player.name, delta: outcome.delta }
    );
    this.setSoundCue(state, 'wrong');

    if (!q.attemptedPlayerIds.includes(player.id)) {
      q.attemptedPlayerIds.push(player.id);
    }

    const shouldReopen =
      reopenBuzzerOverride !== undefined
        ? reopenBuzzerOverride
        : state.settings.reopenBuzzerOnWrong;

    const remainingEligible = state.players.filter(
      (p) => p.connected && !q.attemptedPlayerIds.includes(p.id)
    );

    if (shouldReopen && remainingEligible.length > 0) {
      q.buzzWinnerId = null;
      q.buzzWinnerName = null;
      q.priorityPlayerId = null;
      q.priorityPlayerName = null;
      q.buzzerOpen = true;
      return;
    }

    // Закрываем вопрос и передаем ход следующему по очереди
    state.activeQuestion = null;
    this.advanceTurnIfNeeded(state, player.id, true);
    this.checkRoundCompletion(state);
  }

  static manualScore(
    state: RoomEngineData,
    playerId: string,
    mode: 'ADD' | 'SUBTRACT' | 'SET',
    amount: number,
    reason?: string
  ): void {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) {
      throw new Error('Игрок не найден');
    }

    this.saveUndoFrame(state);
    const { newScore, delta } = ScoreService.computeManualScore(player.score, mode, amount);
    player.score = newScore;
    player.lastDelta = delta;

    const sign = delta >= 0 ? `+${delta}` : `${delta}`;
    const note = reason ? ` — ${reason}` : '';
    this.pushEvent(
      state,
      'SCORE_MANUAL',
      `Ведущий изменил счет игрока ${player.name}: ${sign} (итого ${newScore})${note}`,
      { playerId: player.id, playerName: player.name, delta }
    );
  }

  static setTurn(state: RoomEngineData, playerId: string): void {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) {
      throw new Error('Игрок не найден');
    }
    this.saveUndoFrame(state);
    state.currentTurnPlayerId = player.id;
    this.pushEvent(state, 'TURN_CHANGED', `Ведущий передал ход игроку ${player.name}`, {
      playerId: player.id,
      playerName: player.name,
    });
  }

  static restoreCell(state: RoomEngineData, cellId: string): void {
    const cell = state.board.find((c) => c.id === cellId);
    if (!cell) {
      throw new Error('Ячейка не найдена');
    }
    if (!cell.used) return;
    this.saveUndoFrame(state);
    cell.used = false;
    if (state.status === 'ROUND_END') {
      state.status = 'PLAYING';
    }
    this.pushEvent(
      state,
      'CELL_RESTORED',
      `Ведущий восстановил ячейку: ${cell.categoryName} (${cell.value})`
    );
  }

  static placeModifier(
    state: RoomEngineData,
    cellId: string,
    modifierType: ModifierType | null
  ): void {
    const cell = state.board.find((c) => c.id === cellId);
    if (!cell) {
      throw new Error('Ячейка не найдена');
    }
    if (cell.used) {
      throw new Error('Нельзя добавить модификатор в уже разыгранную ячейку');
    }
    this.saveUndoFrame(state);
    cell.isModifier = modifierType !== null;
    cell.modifierType = modifierType;
  }

  static undo(state: RoomEngineData): void {
    const frame = state.undoStack.pop();
    if (!frame) {
      throw new Error('Нет действий для отмены');
    }
    state.status = frame.status;
    state.currentRound = frame.currentRound;
    state.currentTurnPlayerId = frame.currentTurnPlayerId;
    state.nextPriorityPlayerId = frame.nextPriorityPlayerId;
    state.players = frame.players;
    state.board = frame.board;
    state.activeQuestion = frame.activeQuestion;
    state.activeModifier = frame.activeModifier;

    this.pushEvent(state, 'ACTION_UNDONE', 'Ведущий отменил последнее действие');
  }

  static togglePause(state: RoomEngineData): void {
    if (state.status === 'PLAYING') {
      state.status = 'PAUSED';
      this.pushEvent(state, 'GAME_PAUSED', 'Игра поставлена на паузу');
    } else if (state.status === 'PAUSED') {
      state.status = 'PLAYING';
      this.pushEvent(state, 'GAME_RESUMED', 'Игра возобновлена');
    } else {
      throw new Error('Пауза доступна только во время активной игры');
    }
  }

  static finishGame(state: RoomEngineData): void {
    state.status = 'FINISHED';
    state.activeQuestion = null;
    state.activeModifier = null;

    const standings = ScoreService.computeStandings(state.players);
    const winners = standings.filter((s) => s.isWinner).map((s) => s.name);
    const winnerText =
      winners.length > 1
        ? `Ничья! Победители: ${winners.join(', ')}`
        : winners.length === 1
        ? `Победитель игры: ${winners[0]}!`
        : 'Игра завершена';

    this.pushEvent(state, 'GAME_FINISHED', winnerText);
    this.setSoundCue(state, 'gameFinish');
  }

  static resetForNewGame(state: RoomEngineData): void {
    state.status = 'SETUP';
    state.currentRound = 1;
    state.currentTurnPlayerId = null;
    state.nextPriorityPlayerId = null;
    state.board = [];
    state.boardCategories = [];
    state.boardValues = [];
    state.cellQuestions = {};
    state.activeQuestion = null;
    state.activeModifier = null;
    state.undoStack = [];
    state.players.forEach((p) => {
      p.score = 0;
      p.lastDelta = null;
      p.buffs = { doubleNext: false, shieldActive: false, extraTurns: 0 };
    });
    this.pushEvent(state, 'ROOM_CREATED', 'Комната сброшена для новой игры');
  }

  private static advanceTurnIfNeeded(
    state: RoomEngineData,
    referencePlayerId: string | null,
    wasWrong: boolean
  ): void {
    // Проверяем, есть ли у текущего владельца хода неиспользованный доп. ход
    const current = state.players.find((p) => p.id === state.currentTurnPlayerId);
    if (current && current.buffs.extraTurns > 0 && !wasWrong) {
      current.buffs.extraTurns -= 1;
      return;
    }

    const fromId = state.currentTurnPlayerId ?? referencePlayerId;
    state.currentTurnPlayerId = this.findNextTurnPlayer(state, fromId);
  }

  static findNextTurnPlayer(
    state: RoomEngineData,
    currentId: string | null
  ): string | null {
    if (state.players.length === 0) return null;
    const ordered = [...state.players].sort((a, b) => a.turnOrder - b.turnOrder);
    const currentIdx = ordered.findIndex((p) => p.id === currentId);

    // Ищем следующего подключенного игрока, если все отключены — берем следующего по списку
    for (let offset = 1; offset <= ordered.length; offset++) {
      const candidate = ordered[(currentIdx + offset) % ordered.length];
      if (candidate.connected) return candidate.id;
    }
    return ordered[(currentIdx + 1) % ordered.length].id;
  }

  private static checkRoundCompletion(state: RoomEngineData): void {
    if (state.board.length === 0) return;
    const allUsed = state.board.every((c) => c.used);
    if (!allUsed) return;

    if (state.currentRound >= 3) {
      this.finishGame(state);
    } else {
      state.status = 'ROUND_END';
      this.pushEvent(state, 'ROUND_ENDED', `Тур ${state.currentRound} завершен!`);
      this.setSoundCue(state, 'roundTransition');
    }
  }

  /**
   * Проецирует состояние для конкретной роли.
   * КРИТИЧЕСКИ ВАЖНО ДЛЯ БЕЗОПАСНОСТИ:
   * - Игрокам и ТВ-экрану никогда не отправляется правильный ответ до revealAnswer.
   * - Игрокам и ТВ-экрану скрывается наличие модификаторов в неразыгранных ячейках.
   */
  static projectForRole(
    state: RoomEngineData,
    role: ParticipantRole
  ): RoomStateSnapshot {
    const isHost = role === 'HOST';

    const projectedBoard: BoardCell[] = state.board.map((cell) => {
      if (isHost || cell.used) return { ...cell };
      return {
        ...cell,
        isModifier: false,
        modifierType: null,
      };
    });

    let projectedQuestion: ActiveQuestionState | null = null;
    if (state.activeQuestion) {
      const showAnswer = isHost || state.activeQuestion.answerRevealed;
      projectedQuestion = {
        ...state.activeQuestion,
        answer: showAnswer ? state.activeQuestion.answer : undefined,
        explanation: showAnswer ? state.activeQuestion.explanation : undefined,
      };
    }

    return {
      roomId: state.roomId,
      code: state.code,
      status: state.status,
      currentRound: state.currentRound,
      settings: state.settings,
      players: [...state.players].sort((a, b) => a.turnOrder - b.turnOrder),
      currentTurnPlayerId: state.currentTurnPlayerId,
      nextPriorityPlayerId: state.nextPriorityPlayerId,
      board: projectedBoard,
      boardCategories: state.boardCategories,
      boardValues: state.boardValues,
      activeQuestion: projectedQuestion,
      activeModifier: state.activeModifier
        ? {
            ...state.activeModifier,
            modifierType:
              isHost || state.activeModifier.winnerId !== null
                ? state.activeModifier.modifierType
                : null,
          }
        : null,
      history: isHost || state.status === 'FINISHED' ? state.history : state.history.slice(0, 15),
      canUndo: isHost && state.undoStack.length > 0,
      standings: ScoreService.computeStandings(state.players),
      soundCue: state.soundCue,
    };
  }
}
