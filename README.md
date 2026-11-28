# СВОЯК — Многопользовательская интеллектуальная веб-викторина

Полноценная веб-система в стиле телевизионного интеллектуального шоу с поддержкой реального времени, честной серверной кнопкой ответа, тремя турами, системой модификаторов, вопросами с изображениями, отдельным мобильным экраном игрока и режимом трансляции для ТВ / проектора.

## Стек технологий

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Socket.IO Client, Web Audio API
- **Backend:** Node.js, Express, TypeScript, Socket.IO, Zod, Multer + Sharp, Helmet, Rate Limit
- **Database:** PostgreSQL + Prisma ORM
- **Testing:** Vitest (unit & integration), Playwright (E2E)
- **Deploy:** Docker, Docker Compose, Nginx (WebSocket + HTTPS)

## Архитектура проекта

```
svoyak/
├── shared/          # Общие типы, контракты Socket.IO, Zod-схемы, каталог модификаторов
├── backend/
│   ├── prisma/      # schema.prisma, SQL-миграции, seed (20 категорий, 120 вопросов)
│   └── src/
│       ├── engine/  # GameEngine, ModifierService, ScoreService (чистый серверный движок)
│       ├── services/# RoomService, QuestionService, UploadService
│       ├── routes/  # REST API (rooms, categories, questions, uploads)
│       ├── socket/  # Socket.IO обработчики с ролевой проекцией состояния
│       └── __tests__/ # Тесты Vitest
├── frontend/
│   └── src/
│       ├── pages/      # HomePage, HostPage, PlayerPage, TvPage, LibraryPage
│       ├── components/ # GameBoard, QuestionModal, ModifierModal, PlayerPanel, RoundSetup, FinalResults, HistoryDrawer
│       ├── services/   # REST API & Socket.IO клиент
│       └── utils/      # Web Audio API звуковые эффекты
├── e2e/             # Сквозные тесты Playwright
├── nginx/           # Конфигурация reverse proxy (WebSocket + HTTPS)
└── scripts/         # Скрипт резервного копирования PostgreSQL
```

## Быстрый запуск через Docker Compose

```bash
cp .env.example .env
# Отредактируйте SESSION_SECRET и POSTGRES_PASSWORD в .env
docker compose up -d --build
# Наполнение стартовой базы (20 категорий, 120 вопросов)
docker compose exec app npx tsx backend/prisma/seed.ts
```

Приложение откроется по адресу: **http://localhost:4000**

## Локальный запуск для разработки

1. Установите зависимости:
   ```bash
   npm install
   ```
2. Создайте `.env` из `.env.example` и укажите свой `DATABASE_URL` для PostgreSQL.
3. Примените миграции и заполните библиотеку вопросов:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
4. Запустите shared, backend и frontend в режиме разработки:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API + Socket.IO: `http://localhost:4000`

## Запуск тестов

```bash
# Модульные и интеграционные тесты игрового движка и модификаторов (Vitest)
npm test

# Сквозные многопользовательские тесты (Playwright, при запущенном приложении)
cd e2e && npm install && npx playwright install chromium && npm test
```

Подробная инструкция по развертыванию на VPS/облаке, настройке домена, HTTPS и бэкапов находится в [DEPLOYMENT.md](./DEPLOYMENT.md).
