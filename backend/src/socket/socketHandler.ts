import { Server, Socket } from 'socket.io';
import {
  ClientToServerEvents,
  JudgeAnswerSchema,
  ManualScoreSchema,
  ModifierType,
  ParticipantRole,
  RoomSettingsSchema,
  ServerToClientEvents,
} from '@svoyak/shared';
import { GameEngine } from '../engine/GameEngine';
import { RoomService } from '../services/RoomService';
import { QuestionService } from '../services/QuestionService';

interface SocketAuthData {
  code?: string;
  role?: ParticipantRole;
  playerId?: string;
  token?: string;
  lastEventAt?: number;
  eventCount?: number;
}

type TypedServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketAuthData>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketAuthData>;

function hostChannel(code: string) {
  return `room:${code}:HOST`;
}
function playerChannel(code: string) {
  return `room:${code}:PLAYER`;
}
function tvChannel(code: string) {
  return `room:${code}:TV`;
}
function playerPersonalChannel(code: string, playerId: string) {
  return `room:${code}:P:${playerId}`;
}

/**
 * Рассылает каждому типу клиентов только его безопасную проекцию состояния.
 * Правильные ответы и скрытые модификаторы не попадают игрокам и на ТВ.
 */
async function broadcastRoomState(io: TypedServer, code: string): Promise<void> {
  const room = await RoomService.loadRoom(code);
  if (!room) return;

  const hostSnapshot = GameEngine.projectForRole(room.state, 'HOST');
  const playerSnapshot = GameEngine.projectForRole(room.state, 'PLAYER');
  const tvSnapshot = GameEngine.projectForRole(room.state, 'TV');

  io.to(hostChannel(room.state.code)).emit('room:state', hostSnapshot);
  io.to(playerChannel(room.state.code)).emit('room:state', playerSnapshot);
  io.to(tvChannel(room.state.code)).emit('room:state', tvSnapshot);

  // Сбрасываем одноразовый звуковой сигнал после рассылки
  room.state.soundCue = null;
}

function checkRateLimit(socket: TypedSocket): boolean {
  const now = Date.now();
  if (!socket.data.lastEventAt || now - socket.data.lastEventAt > 2000) {
    socket.data.lastEventAt = now;
    socket.data.eventCount = 1;
    return true;
  }
  socket.data.eventCount = (socket.data.eventCount ?? 0) + 1;
  return socket.data.eventCount <= 25;
}

function requireHost(socket: TypedSocket, code: string): void {
  if (socket.data.role !== 'HOST' || socket.data.code !== code.toUpperCase()) {
    throw new Error('Доступ запрещен: требуется роль ведущего');
  }
}

export function registerSocketHandlers(io: TypedServer): void {
  io.on('connection', (socket: TypedSocket) => {
    socket.on('room:subscribe', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        const verified = await RoomService.verifyAuth(code, payload.role, payload.token);

        socket.data.code = code;
        socket.data.role = verified.role;
        socket.data.playerId = verified.playerId;
        socket.data.token = payload.token;

        if (verified.role === 'HOST') {
          await socket.join(hostChannel(code));
        } else if (verified.role === 'TV') {
          await socket.join(tvChannel(code));
        } else if (verified.role === 'PLAYER' && verified.playerId) {
          await socket.join(playerChannel(code));
          await socket.join(playerPersonalChannel(code, verified.playerId));
          GameEngine.setPlayerConnected(verified.room.state, verified.playerId, true);
          await RoomService.persistRoom(code);
          await broadcastRoomState(io, code);
        }

        const snapshot = GameEngine.projectForRole(verified.room.state, verified.role);
        cb({ ok: true, data: snapshot });
      } catch (err: any) {
        cb({ ok: false, error: err.message || 'Ошибка подключения к комнате' });
      }
    });

    socket.on('host:updateSettings', async (payload, cb) => {
      try {
        if (!checkRateLimit(socket)) throw new Error('Слишком много запросов');
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const parsed = RoomSettingsSchema.safeParse(payload.settings);
        if (!parsed.success) {
          throw new Error(parsed.error.issues[0]?.message ?? 'Некорректные настройки');
        }

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.updateSettings(room.state, parsed.data as any);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:startGame', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        const round1Ids = room.state.settings.rounds[0]?.categoryIds ?? [];
        const pools = await QuestionService.getPoolsForCategoryIds(round1Ids);

        GameEngine.startGame(room.state, pools);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:nextRound', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        const nextRoundNum = room.state.currentRound + 1;
        const roundCfg = room.state.settings.rounds.find((r) => r.roundNumber === nextRoundNum);
        const pools = roundCfg
          ? await QuestionService.getPoolsForCategoryIds(roundCfg.categoryIds)
          : [];

        GameEngine.startNextRound(room.state, pools);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:kickPlayer', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.kickPlayer(room.state, payload.playerId);
        RoomService.removePlayerToken(code, payload.playerId);

        io.to(playerPersonalChannel(code, payload.playerId)).emit('room:kicked', {
          reason: 'Ведущий удалил вас из игровой комнаты',
        });

        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('game:selectCell', async (payload, cb) => {
      try {
        if (!checkRateLimit(socket)) throw new Error('Слишком много запросов');
        const code = payload.code.trim().toUpperCase();
        if (socket.data.code !== code || !socket.data.role) {
          throw new Error('Вы не подключены к этой комнате');
        }

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.selectCell(
          room.state,
          payload.cellId,
          socket.data.role,
          socket.data.playerId
        );
        await broadcastRoomState(io, code);
        cb({ ok: true });
        RoomService.persistRoom(code).catch((e) => console.error('persistRoom selectCell error:', e));
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('game:buzz', async (payload, cb) => {
      try {
        if (!checkRateLimit(socket)) throw new Error('Слишком частые нажатия');
        const code = payload.code.trim().toUpperCase();
        if (socket.data.role !== 'PLAYER' || !socket.data.playerId || socket.data.code !== code) {
          throw new Error('Нажимать кнопку могут только подключенные игроки');
        }

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        // Синхронный атомарный вызов без await до проверки блокировки!
        const result = GameEngine.buzz(room.state, socket.data.playerId);

        if (result.accepted) {
          cb({ ok: true, data: { accepted: true, winnerName: result.winnerName } });
          await broadcastRoomState(io, code);
          RoomService.persistRoom(code).catch((e) => console.error('persistRoom buzz error:', e));
        } else {
          cb({
            ok: true,
            data: { accepted: false, winnerName: result.winnerName },
            error: result.reason,
          });
        }
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:judgeAnswer', async (payload, cb) => {
      try {
        const parsed = JudgeAnswerSchema.safeParse(payload);
        if (!parsed.success) {
          throw new Error(parsed.error.issues[0]?.message ?? 'Некорректные параметры оценки');
        }
        const code = parsed.data.code;
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.judgeAnswer(
          room.state,
          parsed.data.verdict,
          parsed.data.customDelta,
          parsed.data.reopenBuzzer
        );
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:revealAnswer', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.revealAnswer(room.state);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:reopenBuzzer', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.reopenBuzzer(room.state);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:manualScore', async (payload, cb) => {
      try {
        const parsed = ManualScoreSchema.safeParse(payload);
        if (!parsed.success) {
          throw new Error(parsed.error.issues[0]?.message ?? 'Некорректные данные счета');
        }
        const code = parsed.data.code;
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.manualScore(
          room.state,
          parsed.data.playerId,
          parsed.data.mode,
          parsed.data.amount,
          parsed.data.reason
        );
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:setTurn', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.setTurn(room.state, payload.playerId);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:restoreCell', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.restoreCell(room.state, payload.cellId);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:placeModifier', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.placeModifier(
          room.state,
          payload.cellId,
          payload.modifierType as ModifierType | null
        );
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('game:selectModifierTarget', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        if (socket.data.code !== code || !socket.data.role) {
          throw new Error('Вы не подключены к комнате');
        }

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.selectModifierTarget(
          room.state,
          payload.targetPlayerId,
          socket.data.role,
          socket.data.playerId
        );
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:closeModifier', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.closeModifier(room.state);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:undo', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.undo(room.state);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:togglePause', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.togglePause(room.state);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:finishGame', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.finishGame(room.state);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('host:resetForNewGame', async (payload, cb) => {
      try {
        const code = payload.code.trim().toUpperCase();
        requireHost(socket, code);

        const room = await RoomService.loadRoom(code);
        if (!room) throw new Error('Комната не найдена');

        GameEngine.resetForNewGame(room.state);
        await RoomService.persistRoom(code);
        await broadcastRoomState(io, code);
        cb({ ok: true });
      } catch (err: any) {
        cb({ ok: false, error: err.message });
      }
    });

    socket.on('disconnect', async () => {
      try {
        if (socket.data.role === 'PLAYER' && socket.data.code && socket.data.playerId) {
          const room = await RoomService.loadRoom(socket.data.code);
          if (!room) return;
          GameEngine.setPlayerConnected(room.state, socket.data.playerId, false);
          await RoomService.persistRoom(socket.data.code);
          await broadcastRoomState(io, socket.data.code);
        }
      } catch (err) {
        console.error('Ошибка при отключении сокета:', err);
      }
    });
  });
}
