# Руководство по развертыванию «СВОЯК» на сервере (VPS / Cloud)

Приложению требуются постоянные WebSocket-соединения (Socket.IO) и база данных PostgreSQL. Оптимальный вариант — любой Linux VPS (Ubuntu 22.04/24.04, 1–2 vCPU, 1–2 ГБ RAM) или облачная платформа с поддержкой Docker и WebSockets (например, DigitalOcean, Hetzner, Timeweb Cloud, Selectel, Railway, Render).

## 1. Подготовка VPS

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-plugin nginx certbot python3-certbot-nginx git
sudo systemctl enable --now docker nginx
```

## 2. Загрузка проекта и настройка окружения

```bash
git clone <URL_вашего_репозитория> /opt/svoyak
cd /opt/svoyak
cp .env.example .env
nano .env
```

Обязательно заполните в `.env`:
- `POSTGRES_PASSWORD` — надежный пароль базы данных.
- `SESSION_SECRET` — случайная строка длиной от 32 символов (`openssl rand -hex 32`).
- `CORS_ORIGIN` — ваш домен с протоколом, например `https://svoyak.example.com`.
- `PORT=4000`, `TRUST_PROXY=1`.

## 3. Сборка и запуск контейнеров

```bash
docker compose up -d --build
# Проверка статуса
docker compose ps
# Заполнение стартовой библиотеки (20 категорий, 120 вопросов)
docker compose exec app npx tsx backend/prisma/seed.ts
# Проверка healthcheck
curl http://127.0.0.1:4000/api/health
```

## 4. Настройка домена, Nginx (WebSocket) и HTTPS

1. В панели DNS вашего домена создайте `A`-запись, указывающую на IP-адрес сервера.
2. Скопируйте готовый шаблон Nginx:
   ```bash
   sudo cp nginx/nginx.conf.example /etc/nginx/sites-available/svoyak
   sudo sed -i 's/svoyak.example.com/ваш-домен.ru/g' /etc/nginx/sites-available/svoyak
   sudo ln -s /etc/nginx/sites-available/svoyak /etc/nginx/sites-enabled/svoyak
   sudo rm -f /etc/nginx/sites-enabled/default
   ```
3. Выпустите бесплатный SSL-сертификат Let's Encrypt:
   ```bash
   sudo certbot --nginx -d ваш-домен.ru
   sudo nginx -t && sudo systemctl reload nginx
   ```
4. Конфигурация `nginx/nginx.conf.example` уже включает `proxy_http_version 1.1`, `Upgrade` / `Connection "upgrade"` и таймаут `86400s` для стабильной работы Socket.IO через HTTPS.

## 5. Резервное копирование PostgreSQL

Скрипт `scripts/backup-db.sh` создает сжатые дампы БД и автоматически удаляет бэкапы старше 14 дней:

```bash
chmod +x scripts/backup-db.sh
./scripts/backup-db.sh /var/backups/svoyak
```

Добавьте ежедневный бэкап в `crontab -e` (в 03:00 ночи):

```cron
0 3 * * * /opt/svoyak/scripts/backup-db.sh /var/backups/svoyak >> /var/log/svoyak-backup.log 2>&1
```

Восстановление из бэкапа:
```bash
gunzip -c /var/backups/svoyak/svoyak_YYYYMMDD_HHMMSS.sql.gz | docker exec -i svoyak-postgres psql -U svoyak -d svoyak
```
