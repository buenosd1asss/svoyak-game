import { FinalStanding, PlayerState } from '@svoyak/shared';

export interface AnswerScoreOutcome {
  delta: number;
  usedDouble: boolean;
  usedShield: boolean;
  newScore: number;
}

export class ScoreService {
  /**
   * Вычисляет изменение счета при правильном или неправильном ответе с учетом баффов.
   * Отрицательный счет полностью разрешен (не ограничен нулем).
   */
  static computeAnswerOutcome(
    player: PlayerState,
    baseValue: number,
    isCorrect: boolean,
    customDelta?: number
  ): AnswerScoreOutcome {
    let usedDouble = false;
    let usedShield = false;

    if (typeof customDelta === 'number') {
      const newScore = player.score + customDelta;
      return {
        delta: customDelta,
        usedDouble: false,
        usedShield: false,
        newScore,
      };
    }

    let amount = Math.abs(baseValue);

    if (player.buffs.doubleNext) {
      amount *= 2;
      usedDouble = true;
    }

    if (isCorrect) {
      const delta = amount;
      return {
        delta,
        usedDouble,
        usedShield: false,
        newScore: player.score + delta,
      };
    }

    // Неправильный ответ
    if (player.buffs.shieldActive) {
      usedShield = true;
      return {
        delta: 0,
        usedDouble,
        usedShield: true,
        newScore: player.score,
      };
    }

    const delta = -amount;
    return {
      delta,
      usedDouble,
      usedShield: false,
      newScore: player.score + delta,
    };
  }

  /**
   * Ручное изменение счета ведущим (начислить, списать, установить произвольное значение).
   */
  static computeManualScore(
    currentScore: number,
    mode: 'ADD' | 'SUBTRACT' | 'SET',
    amount: number
  ): { newScore: number; delta: number } {
    if (mode === 'ADD') {
      const delta = Math.abs(amount);
      return { newScore: currentScore + delta, delta };
    }
    if (mode === 'SUBTRACT') {
      const delta = -Math.abs(amount);
      return { newScore: currentScore + delta, delta };
    }
    // SET
    const newScore = amount;
    return { newScore, delta: newScore - currentScore };
  }

  /**
   * Итоговая таблица мест по убыванию баллов с корректной обработкой ничьей и разрывов.
   */
  static computeStandings(players: PlayerState[]): FinalStanding[] {
    if (players.length === 0) return [];

    const sorted = [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.turnOrder - b.turnOrder;
    });

    const leaderScore = sorted[0].score;
    const scoreCounts = new Map<number, number>();
    for (const p of sorted) {
      scoreCounts.set(p.score, (scoreCounts.get(p.score) ?? 0) + 1);
    }

    const standings: FinalStanding[] = [];
    let currentRank = 1;

    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      if (i > 0 && p.score < sorted[i - 1].score) {
        currentRank = i + 1;
      }
      const isTie = (scoreCounts.get(p.score) ?? 0) > 1;
      const prevScore = i > 0 ? sorted[i - 1].score : p.score;

      standings.push({
        rank: currentRank,
        isTie,
        isWinner: currentRank === 1,
        playerId: p.id,
        name: p.name,
        score: p.score,
        gapFromLeader: leaderScore - p.score,
        gapFromPrevious: prevScore - p.score,
      });
    }

    return standings;
  }
}
