import { NextFunction, Request, Response } from 'express';
import { prisma } from '../prisma';
import { config } from '../config';

/**
 * Защищает библиотеку вопросов, категорий и загрузку изображений от обычных игроков.
 * Доступ разрешен только:
 * 1) Ведущему с валидным x-host-token от существующей комнаты;
 * 2) По паролю ведущего x-library-password (если задан LIBRARY_PASSWORD).
 */
export async function requireHostAccess(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const hostToken = (req.header('x-host-token') || '').trim();
    const libraryPassword = (req.header('x-library-password') || '').trim();

    if (libraryPassword && config.LIBRARY_PASSWORD && libraryPassword === config.LIBRARY_PASSWORD) {
      next();
      return;
    }

    if (hostToken) {
      const room = await prisma.room.findUnique({
        where: { hostToken },
        select: { id: true },
      });
      if (room) {
        next();
        return;
      }
    }

    res.status(403).json({
      error: 'Библиотека вопросов доступна только ведущему. Создайте игру или введите пароль ведущего.',
    });
  } catch (err) {
    next(err);
  }
}
