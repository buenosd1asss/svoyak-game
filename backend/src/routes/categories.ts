import { Router } from 'express';
import { CategoryCreateSchema } from '@svoyak/shared';
import { QuestionService } from '../services/QuestionService';

export const categoriesRouter = Router();

categoriesRouter.get('/', async (req, res, next) => {
  try {
    const includeQuestions = req.query.includeQuestions === 'true';
    const categories = await QuestionService.listCategories(includeQuestions);
    res.json(categories);
  } catch (err) {
    next(err);
  }
});

categoriesRouter.post('/', async (req, res, next) => {
  try {
    const parsed = CategoryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Неверные данные категории' });
      return;
    }
    const created = await QuestionService.createCategory(
      parsed.data.name,
      parsed.data.description
    );
    res.status(201).json(created);
  } catch (err: any) {
    if (err?.message) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});

categoriesRouter.patch('/:id', async (req, res, next) => {
  try {
    const parsed = CategoryCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Неверные данные категории' });
      return;
    }
    const updated = await QuestionService.updateCategory(req.params.id, parsed.data);
    res.json(updated);
  } catch (err: any) {
    if (err?.code === 'P2025') {
      res.status(404).json({ error: 'Категория не найдена' });
      return;
    }
    next(err);
  }
});

categoriesRouter.delete('/:id', async (req, res, next) => {
  try {
    await QuestionService.deleteCategory(req.params.id);
    res.status(204).send();
  } catch (err: any) {
    if (err?.code === 'P2025') {
      res.status(404).json({ error: 'Категория не найдена' });
      return;
    }
    next(err);
  }
});
