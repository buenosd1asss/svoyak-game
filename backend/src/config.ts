import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z
    .string()
    .default('postgresql://svoyak:svoyak_secret_password@localhost:5432/svoyak?schema=public'),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:4000'),
  SESSION_SECRET: z.string().min(16).default('dev-svoyak-secret-key-change-in-prod'),
  TRUST_PROXY: z.string().default('1'),
  UPLOAD_DIR: z.string().default(path.resolve(process.cwd(), 'uploads')),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().min(1).max(25).default(5),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(20).default(120),
  STATIC_FRONTEND_DIR: z.string().optional(),
  LIBRARY_PASSWORD: z.string().default('svoyak-host'),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Ошибка конфигурации переменных окружения:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  maxUploadBytes: parsed.data.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
  trustProxy: parsed.data.TRUST_PROXY === '1' || parsed.data.TRUST_PROXY === 'true',
};
