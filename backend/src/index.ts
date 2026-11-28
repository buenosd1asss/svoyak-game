import http from 'http';
import { Server } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents } from '@svoyak/shared';
import { config } from './config';
import { createApp } from './app';
import { registerSocketHandlers } from './socket/socketHandler';
import { UploadService } from './services/UploadService';
import { prisma } from './prisma';

async function bootstrap() {
  await UploadService.ensureUploadDir();

  const app = createApp();
  const httpServer = http.createServer(app);

  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: config.corsOrigins.includes('*') ? true : config.corsOrigins,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 20000,
    pingTimeout: 25000,
  });

  registerSocketHandlers(io);

  httpServer.listen(config.PORT, config.HOST, () => {
    console.log(
      `[СВОЯК] Сервер запущен на http://${config.HOST}:${config.PORT} (${config.NODE_ENV})`
    );
  });

  const shutdown = async () => {
    console.log('[СВОЯК] Завершение работы сервера...');
    io.close();
    httpServer.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('Критическая ошибка запуска сервера:', err);
  process.exit(1);
});
