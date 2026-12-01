import crypto from 'crypto';
import { DEFAULT_ROOM_SETTINGS, ParticipantRole, RoomStateSnapshot } from '@svoyak/shared';
import { prisma } from '../prisma';
import { GameEngine, RoomEngineData } from '../engine/GameEngine';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return code;
}

function generateSecureToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

interface CachedRoom {
  state: RoomEngineData;
  hostToken: string;
  playerTokens: Map<string, string>; // token -> playerId
}

export class RoomService {
  private static cache = new Map<string, CachedRoom>(); // code -> CachedRoom

  static async createRoom(): Promise<{
    code: string;
    roomId: string;
    hostToken: string;
    state: RoomStateSnapshot;
  }> {
    let code = generateRoomCode(6);
    for (let attempt = 0; attempt < 10; attempt++) {
      const exists = await prisma.room.findUnique({ where: { code } });
      if (!exists) break;
      code = generateRoomCode(6);
    }

    const hostToken = generateSecureToken();
    const roomId = crypto.randomUUID();
    const state = GameEngine.createInitialState(roomId, code);

    // Автоматически предзаполняем туры доступными категориями из библиотеки
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        questions: { select: { roundHint: true }, take: 1 },
        _count: { select: { questions: true } },
      },
    });
    const r1 = categories.filter((c) => c._count.questions >= 6 && (c.questions[0]?.roundHint ?? 1) === 1);
    const r2 = categories.filter((c) => c._count.questions >= 5 && (c.questions[0]?.roundHint ?? 1) === 2);
    const r3 = categories.filter((c) => c._count.questions >= 6 && (c.questions[0]?.roundHint ?? 1) === 3);
    const fallback6 = categories.filter((c) => c._count.questions >= 6);
    const fallback5 = categories.filter((c) => c._count.questions >= 5);

    state.settings.rounds[0].categoryIds = (r1.length >= 5 ? r1 : fallback6).slice(0, 5).map((c) => c.id);
    state.settings.rounds[1].categoryIds = (r2.length >= 5 ? r2 : fallback5.slice(5)).slice(0, 5).map((c) => c.id);
    state.settings.rounds[2].categoryIds = (r3.length >= 5 ? r3 : fallback6.slice(10)).slice(0, 5).map((c) => c.id);

    await prisma.room.create({
      data: {
        id: roomId,
        code,
        hostToken,
        status: state.status,
        currentRound: state.currentRound,
        settingsJson: state.settings as any,
        stateJson: state as any,
      },
    });

    await prisma.gameEvent.create({
      data: {
        roomId,
        type: 'ROOM_CREATED',
        message: `Создана игровая комната ${code}`,
        roundNumber: 1,
      },
    });

    this.cache.set(code, {
      state,
      hostToken,
      playerTokens: new Map(),
    });

    return {
      code,
      roomId,
      hostToken,
      state: GameEngine.projectForRole(state, 'HOST'),
    };
  }

  static async loadRoom(rawCode: string): Promise<CachedRoom | null> {
    const code = rawCode.trim().toUpperCase();
    const cached = this.cache.get(code);
    if (cached) return cached;

    const dbRoom = await prisma.room.findUnique({
      where: { code },
      include: { players: { orderBy: { turnOrder: 'asc' } } },
    });
    if (!dbRoom) return null;

    const restored = dbRoom.stateJson as unknown as RoomEngineData;
    if (!restored.settings) {
      restored.settings = DEFAULT_ROOM_SETTINGS;
    }

    const playerTokens = new Map<string, string>();
    for (const p of dbRoom.players) {
      playerTokens.set(p.token, p.id);
    }

    const entry: CachedRoom = {
      state: restored,
      hostToken: dbRoom.hostToken,
      playerTokens,
    };
    this.cache.set(code, entry);
    return entry;
  }

  static async joinRoom(
    rawCode: string,
    rawName: string
  ): Promise<{
    code: string;
    playerId: string;
    playerToken: string;
    playerName: string;
    state: RoomStateSnapshot;
  }> {
    const room = await this.loadRoom(rawCode);
    if (!room) {
      throw new Error('Комната с таким кодом не найдена');
    }
    if (room.state.status === 'FINISHED') {
      throw new Error('Игра в этой комнате уже завершена');
    }

    const playerId = crypto.randomUUID();
    const playerToken = generateSecureToken();
    const player = GameEngine.addPlayer(room.state, playerId, rawName);
    room.playerTokens.set(playerToken, playerId);

    await prisma.player.create({
      data: {
        id: player.id,
        roomId: room.state.roomId,
        name: player.name,
        token: playerToken,
        score: player.score,
        lastDelta: player.lastDelta,
        connected: player.connected,
        turnOrder: player.turnOrder,
        buffsJson: player.buffs as any,
      },
    });

    await this.persistRoom(room.state.code);

    return {
      code: room.state.code,
      playerId: player.id,
      playerToken,
      playerName: player.name,
      state: GameEngine.projectForRole(room.state, 'PLAYER'),
    };
  }

  static async verifyAuth(
    rawCode: string,
    role: ParticipantRole,
    token?: string
  ): Promise<{
    room: CachedRoom;
    role: ParticipantRole;
    playerId?: string;
  }> {
    const room = await this.loadRoom(rawCode);
    if (!room) {
      throw new Error('Комната не найдена');
    }

    if (role === 'TV') {
      return { room, role: 'TV' };
    }

    if (role === 'HOST') {
      if (!token || token !== room.hostToken) {
        throw new Error('Нет прав ведущего (неверный или отсутствующий токен)');
      }
      return { room, role: 'HOST' };
    }

    // PLAYER
    if (!token) {
      throw new Error('Токен игрока не указан');
    }
    const playerId = room.playerTokens.get(token);
    if (!playerId) {
      throw new Error('Сессия игрока не найдена или игрок был удален из комнаты');
    }
    const exists = room.state.players.some((p) => p.id === playerId);
    if (!exists) {
      throw new Error('Вы были удалены из комнаты ведущим');
    }
    return { room, role: 'PLAYER', playerId };
  }

  static async persistRoom(rawCode: string): Promise<void> {
    const code = rawCode.trim().toUpperCase();
    const cached = this.cache.get(code);
    if (!cached) return;

    const s = cached.state;

    await prisma.room.update({
      where: { id: s.roomId },
      data: {
        status: s.status,
        currentRound: s.currentRound,
        currentTurnPlayerId: s.currentTurnPlayerId,
        nextPriorityPlayerId: s.nextPriorityPlayerId,
        settingsJson: s.settings as any,
        stateJson: s as any,
      },
    });

    // Синхронизируем таблицу Player в БД
    const activeIds = s.players.map((p) => p.id);
    await prisma.player.deleteMany({
      where: {
        roomId: s.roomId,
        id: { notIn: activeIds },
      },
    });

    for (const p of s.players) {
      await prisma.player.updateMany({
        where: { id: p.id },
        data: {
          score: p.score,
          lastDelta: p.lastDelta,
          connected: p.connected,
          turnOrder: p.turnOrder,
          buffsJson: p.buffs as any,
        },
      });
    }

    // Сохраняем последнее событие в таблицу GameEvent, если оно новое
    const latest = s.history[0];
    if (latest) {
      const existing = await prisma.gameEvent.findUnique({ where: { id: latest.id } });
      if (!existing) {
        await prisma.gameEvent.create({
          data: {
            id: latest.id,
            roomId: s.roomId,
            type: latest.type,
            message: latest.message,
            playerId: latest.playerId ?? null,
            playerName: latest.playerName ?? null,
            delta: latest.delta ?? null,
            roundNumber: latest.roundNumber,
          },
        });
      }
    }
  }

  static removePlayerToken(code: string, playerId: string): void {
    const cached = this.cache.get(code.toUpperCase());
    if (!cached) return;
    for (const [token, pid] of cached.playerTokens.entries()) {
      if (pid === playerId) {
        cached.playerTokens.delete(token);
      }
    }
  }
}
