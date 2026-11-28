import { Router } from 'express';
import { JoinRoomSchema, RoomCodeSchema } from '@svoyak/shared';
import { RoomService } from '../services/RoomService';

export const roomsRouter = Router();

// Создать новую игровую комнату
roomsRouter.post('/', async (_req, res, next) => {
  try {
    const created = await RoomService.createRoom();
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Проверить существование комнаты
roomsRouter.get('/:code', async (req, res, next) => {
  try {
    const parsedCode = RoomCodeSchema.safeParse(req.params.code);
    if (!parsedCode.success) {
      res.status(400).json({ error: parsedCode.error.issues[0]?.message ?? 'Неверный код комнаты' });
      return;
    }
    const room = await RoomService.loadRoom(parsedCode.data);
    if (!room) {
      res.status(404).json({ error: 'Комната не найдена' });
      return;
    }
    res.json({
      code: room.state.code,
      status: room.state.status,
      currentRound: room.state.currentRound,
      playerCount: room.state.players.length,
    });
  } catch (err) {
    next(err);
  }
});

// Присоединиться к комнате как игрок
roomsRouter.post('/:code/join', async (req, res, next) => {
  try {
    const parsed = JoinRoomSchema.safeParse({
      code: req.params.code,
      name: req.body?.name,
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Неверные данные' });
      return;
    }

    const joined = await RoomService.joinRoom(parsed.data.code, parsed.data.name);
    res.status(201).json(joined);
  } catch (err: any) {
    if (err?.message) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});
