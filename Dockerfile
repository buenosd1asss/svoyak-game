FROM node:20-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl python3 make g++
COPY package.json ./
COPY shared/package.json ./shared/
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
RUN npm install
COPY shared ./shared
COPY backend ./backend
COPY frontend ./frontend
RUN npm run build --workspace=shared
RUN npm run db:generate --workspace=backend
RUN npm run build --workspace=backend
RUN npm run build --workspace=frontend

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/shared/package.json ./shared/package.json
COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/backend/package.json ./backend/package.json
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/prisma ./backend/prisma
COPY --from=builder /app/frontend/dist ./frontend/dist
RUN mkdir -p /app/backend/uploads
EXPOSE 4000
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy --schema=backend/prisma/schema.prisma && ./node_modules/.bin/tsx backend/prisma/seed.ts && node backend/dist/index.js"]
