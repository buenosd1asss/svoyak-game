import {
  MODIFIER_CATALOG,
  ModifierDefinition,
  ModifierType,
  PlayerState,
} from '@svoyak/shared';

export interface ModifierExecutionContext {
  winner: PlayerState;
  target?: PlayerState;
  allPlayers: PlayerState[];
  stealAmount: number;
  setNextPriorityPlayer: (playerId: string | null) => void;
  setCurrentTurnPlayer: (playerId: string) => void;
}

export interface ModifierExecutionResult {
  summary: string;
  affectedPlayers: { playerId: string; playerName: string; delta: number | null }[];
}

export type ModifierHandler = (ctx: ModifierExecutionContext) => ModifierExecutionResult;

/**
 * Расширяемый реестр модификаторов.
 * Новые модификаторы можно добавлять через ModifierService.registerHandler()
 * без переписывания игрового движка.
 */
export class ModifierService {
  private static handlers: Map<ModifierType, ModifierHandler> = new Map<
    ModifierType,
    ModifierHandler
  >([
    [
      'FLIP_SCORE',
      ({ winner }) => {
        const oldScore = winner.score;
        const newScore = -oldScore;
        const delta = newScore - oldScore;
        winner.score = newScore;
        winner.lastDelta = delta;
        return {
          summary: `${winner.name} перевернул(а) счет: ${oldScore} → ${newScore}`,
          affectedPlayers: [{ playerId: winner.id, playerName: winner.name, delta }],
        };
      },
    ],
    [
      'PASS_TURN',
      ({ winner, target, setNextPriorityPlayer }) => {
        if (!target) {
          throw new Error('Для модификатора «Передай другому» необходимо выбрать игрока');
        }
        setNextPriorityPlayer(target.id);
        return {
          summary: `${winner.name} передал(а) право приоритетного ответа на следующий вопрос игроку ${target.name}`,
          affectedPlayers: [{ playerId: target.id, playerName: target.name, delta: null }],
        };
      },
    ],
    [
      'DOUBLE_POINTS',
      ({ winner }) => {
        winner.buffs.doubleNext = true;
        return {
          summary: `${winner.name} активировал(а) «Удвоение»: следующий ответ будет оценен в x2`,
          affectedPlayers: [{ playerId: winner.id, playerName: winner.name, delta: null }],
        };
      },
    ],
    [
      'SWAP_SCORES',
      ({ winner, target }) => {
        if (!target) {
          throw new Error('Для модификатора «Обмен счетами» необходимо выбрать игрока');
        }
        const winnerOld = winner.score;
        const targetOld = target.score;
        winner.score = targetOld;
        target.score = winnerOld;
        winner.lastDelta = winner.score - winnerOld;
        target.lastDelta = target.score - targetOld;
        return {
          summary: `${winner.name} (${winnerOld}) и ${target.name} (${targetOld}) обменялись счетами!`,
          affectedPlayers: [
            { playerId: winner.id, playerName: winner.name, delta: winner.lastDelta },
            { playerId: target.id, playerName: target.name, delta: target.lastDelta },
          ],
        };
      },
    ],
    [
      'STEAL_POINTS',
      ({ winner, target, stealAmount }) => {
        if (!target) {
          throw new Error('Для модификатора «Кража баллов» необходимо выбрать игрока');
        }
        const amount = Math.abs(stealAmount);
        target.score -= amount;
        target.lastDelta = -amount;
        winner.score += amount;
        winner.lastDelta = amount;
        return {
          summary: `${winner.name} забрал(а) ${amount} баллов у игрока ${target.name}!`,
          affectedPlayers: [
            { playerId: winner.id, playerName: winner.name, delta: amount },
            { playerId: target.id, playerName: target.name, delta: -amount },
          ],
        };
      },
    ],
    [
      'BANKRUPT',
      ({ winner }) => {
        const oldScore = winner.score;
        const delta = -oldScore;
        winner.score = 0;
        winner.lastDelta = delta;
        return {
          summary: `${winner.name} попал(а) на «Банкрот»! Счет обнулен (${oldScore} → 0)`,
          affectedPlayers: [{ playerId: winner.id, playerName: winner.name, delta }],
        };
      },
    ],
    [
      'EXTRA_TURN',
      ({ winner, setCurrentTurnPlayer }) => {
        winner.buffs.extraTurns += 1;
        setCurrentTurnPlayer(winner.id);
        return {
          summary: `${winner.name} получил(а) «Дополнительный ход» вне очереди!`,
          affectedPlayers: [{ playerId: winner.id, playerName: winner.name, delta: null }],
        };
      },
    ],
    [
      'SHIELD',
      ({ winner }) => {
        winner.buffs.shieldActive = true;
        return {
          summary: `${winner.name} получил(а) «Защиту»: следующее списание баллов не применится`,
          affectedPlayers: [{ playerId: winner.id, playerName: winner.name, delta: null }],
        };
      },
    ],
  ]);

  static registerHandler(type: ModifierType, handler: ModifierHandler): void {
    this.handlers.set(type, handler);
  }

  static getDefinition(type: ModifierType): ModifierDefinition {
    return MODIFIER_CATALOG[type];
  }

  static execute(type: ModifierType, ctx: ModifierExecutionContext): ModifierExecutionResult {
    const handler = this.handlers.get(type);
    if (!handler) {
      throw new Error(`Неизвестный тип модификатора: ${type}`);
    }
    return handler(ctx);
  }
}
