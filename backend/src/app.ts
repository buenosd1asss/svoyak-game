import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { config } from './config';
import { roomsRouter } from './routes/rooms';
import { categoriesRouter } from './routes/categories';
import { questionsRouter } from './routes/questions';
import { uploadsRouter } from './routes/uploads';
import { requireHostAccess } from './middleware/requireHost';

export function createApp() {
  const app = express();

  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
          return cb(null, true);
        }
        return cb(new Error(`CORS запрещен для источника: ${origin}`));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '5mb' }));

  const apiLimiter = rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    max: config.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Слишком много запросов. Повторите попытку чуть позже.' },
  });

  app.use('/api', apiLimiter);

  // Статика загруженных изображений
  app.use(
    '/uploads',
    express.static(path.resolve(config.UPLOAD_DIR), {
      maxAge: '7d',
    })
  );

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'svoyak-backend', timestamp: new Date().toISOString() });
  });

  // REST API маршруты
  app.use('/api/rooms', roomsRouter);
  app.use('/api/categories', requireHostAccess, categoriesRouter);
  app.use('/api/questions', requireHostAccess, questionsRouter);
  app.use('/api/uploads', requireHostAccess, uploadsRouter);

  // В production отдаем собранный фронтенд (SPA fallback)
  const staticDir =
    config.STATIC_FRONTEND_DIR || path.resolve(process.cwd(), '../frontend/dist');
  if (fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  // Глобальный обработчик ошибок
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    const status = typeof err.status === 'number' ? err.status : 500;
    res.status(status).json({
      error: status === 500 ? 'Внутренняя ошибка сервера' : err.message,
    });
  });

  return app;
}
