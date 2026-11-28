import { Router } from 'express';
import { QuestionCreateSchema, QuestionImportSchema } from '@svoyak/shared';
import { QuestionService } from '../services/QuestionService';

export const questionsRouter = Router();

questionsRouter.get('/', async (req, res, next) => {
  try {
    const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined;
    const questions = await QuestionService.listQuestions(categoryId);
    res.json(questions);
  } catch (err) {
    next(err);
  }
});

questionsRouter.get('/export', async (_req, res, next) => {
  try {
    const data = await QuestionService.exportLibrary();
    res.setHeader('Content-Disposition', 'attachment; filename="svoyak-library.json"');
    res.json(data);
  } catch (err) {
    next(err);
  }
});

questionsRouter.post('/import', async (req, res, next) => {
  try {
    const parsed = QuestionImportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Неверный формат файла импорта',
        details: parsed.error.issues.slice(0, 5),
      });
      return;
    }
    const result = await QuestionService.importLibrary(parsed.data);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

questionsRouter.post('/', async (req, res, next) => {
  try {
    const parsed = QuestionCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Неверные данные вопроса' });
      return;
    }
    const created = await QuestionService.createQuestion(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

questionsRouter.patch('/:id', async (req, res, next) => {
  try {
    const parsed = QuestionCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Неверные данные вопроса' });
      return;
    }
    const updated = await QuestionService.updateQuestion(req.params.id, parsed.data);
    res.json(updated);
  } catch (err: any) {
    if (err?.message === 'Вопрос не найден' || err?.code === 'P2025') {
      res.status(404).json({ error: 'Вопрос не найден' });
      return;
    }
    next(err);
  }
});

questionsRouter.delete('/:id', async (req, res, next) => {
  try {
    await QuestionService.deleteQuestion(req.params.id);
    res.status(204).send();
  } catch (err: any) {
    if (err?.code === 'P2025') {
      res.status(404).json({ error: 'Вопрос не найдена' });
      return;
    }
    next(err);
  }
});
