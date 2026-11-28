# Stage 1: Build shared, backend, and frontend
FROM node:20-alpine AS builder

WORKDIR /app

# Install sharp/prisma native dependencies
RUN apk add --no-cache openssl python3 make g++

COPY package.json ./
COPY shared/package.json ./shared/
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN npm install

COPY shared ./shared
COPY backend ./backend
COPY frontend ./frontend

# Build shared types first
RUN npm run build --workspace=shared
# Generate Prisma client and build backend
RUN npm run db:generate --workspace=backend
RUN npm run build --workspace=backend
# Build frontend static bundle
RUN npm run build --workspace=frontend

# Stage 2: Production runtime
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

RUN apk add --no-cache openssl

COPY package.json ./
COPY shared/package.json ./shared/
COPY backend/package.json ./backend/

RUN npm install --omit=dev

# Copy built artifacts
COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/prisma ./backend/prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/frontend/dist ./frontend/dist

# Ensure uploads directory exists
RUN mkdir -p /app/backend/uploads

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:4000/api/health || exit 1

CMD ["sh", "-c", "npx prisma migrate deploy --schema=backend/prisma/schema.prisma && node backend/dist/index.js"]
