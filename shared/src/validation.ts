import { z } from 'zod';
import { ALL_MODIFIER_TYPES } from './modifiers';

export const ModifierTypeSchema = z.enum(ALL_MODIFIER_TYPES as [string, ...string[]]);

export const RoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,8}$/, 'Код комнаты должен содержать от 4 до 8 латинских букв и цифр');

export const PlayerNameSchema = z
  .string()
  .trim()
  .min(2, 'Имя игрока должно содержать минимум 2 символа')
  .max(24, 'Имя игрока не должно превышать 24 символа');

export const RoundConfigSchema = z.object({
  roundNumber: z.number().int().min(1).max(3),
  categoryIds: z.array(z.string().min(1)),
  values: z.array(z.number().int().min(10).max(100000)).min(1).max(10),
  maxCategories: z.number().int().min(1).max(12),
});

export const ModifierConfigSchema = z.object({
  enabledTypes: z.array(ModifierTypeSchema),
  spawnProbability: z.number().min(0).max(50),
  stealAmount: z.number().int().min(50).max(10000),
});

export const RoomSettingsSchema = z.object({
  reopenBuzzerOnWrong: z.boolean(),
  allowPlayerCellSelect: z.boolean(),
  modifiers: ModifierConfigSchema,
  rounds: z.array(RoundConfigSchema).length(3),
});

export const JoinRoomSchema = z.object({
  code: RoomCodeSchema,
  name: PlayerNameSchema,
});

export const JudgeAnswerSchema = z.object({
  code: RoomCodeSchema,
  verdict: z.enum(['CORRECT', 'WRONG', 'SKIP']),
  customDelta: z.number().int().min(-100000).max(100000).optional(),
  reopenBuzzer: z.boolean().optional(),
});

export const ManualScoreSchema = z.object({
  code: RoomCodeSchema,
  playerId: z.string().min(1),
  mode: z.enum(['ADD', 'SUBTRACT', 'SET']),
  amount: z.number().int().min(-1000000).max(1000000),
  reason: z.string().max(120).optional(),
});

export const CategoryCreateSchema = z.object({
  name: z.string().trim().min(2, 'Название минимум 2 символа').max(80),
  description: z.string().trim().max(300).optional().nullable(),
});

export const QuestionCreateSchema = z.object({
  categoryId: z.string().min(1, 'Выберите категорию'),
  text: z.string().trim().min(5, 'Текст вопроса минимум 5 символов').max(1000),
  answer: z.string().trim().min(1, 'Укажите правильный ответ').max(500),
  value: z.number().int().min(10).max(100000),
  difficulty: z.number().int().min(1).max(5).default(1),
  imageUrl: z.string().max(500).optional().nullable(),
  explanation: z.string().trim().max(1000).optional().nullable(),
  roundHint: z.number().int().min(1).max(3).default(1),
});

export const QuestionImportSchema = z.object({
  categories: z.array(
    z.object({
      name: z.string().trim().min(2).max(80),
      description: z.string().trim().max(300).optional().nullable(),
      questions: z.array(
        z.object({
          text: z.string().trim().min(5).max(1000),
          answer: z.string().trim().min(1).max(500),
          value: z.number().int().min(10).max(100000),
          difficulty: z.number().int().min(1).max(5).default(1),
          imageUrl: z.string().max(500).optional().nullable(),
          explanation: z.string().trim().max(1000).optional().nullable(),
          roundHint: z.number().int().min(1).max(3).default(1),
        })
      ),
    })
  ),
});
