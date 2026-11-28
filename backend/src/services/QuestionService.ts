import { CategoryDTO, QuestionWithAnswer } from '@svoyak/shared';
import { prisma } from '../prisma';
import { CategoryQuestionPool } from '../engine/GameEngine';
import { UploadService } from './UploadService';

export class QuestionService {
  static async listCategories(includeQuestions = false): Promise<CategoryDTO[]> {
    const rows = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: includeQuestions
        ? {
            questions: {
              orderBy: [{ difficulty: 'asc' }, { value: 'asc' }],
            },
          }
        : {
            _count: { select: { questions: true } },
          },
    });

    return rows.map((cat: any) => ({
      id: cat.id,
      name: cat.name,
      description: cat.description,
      questionCount: includeQuestions ? cat.questions.length : cat._count.questions,
      questions: includeQuestions
        ? cat.questions.map((q: any) => ({
            id: q.id,
            categoryId: q.categoryId,
            categoryName: cat.name,
            text: q.text,
            answer: q.answer,
            value: q.value,
            difficulty: q.difficulty,
            imageUrl: q.imageUrl,
            explanation: q.explanation,
            roundHint: q.roundHint,
          }))
        : undefined,
    }));
  }

  static async createCategory(name: string, description?: string | null): Promise<CategoryDTO> {
    const existing = await prisma.category.findUnique({ where: { name: name.trim() } });
    if (existing) {
      throw new Error(`Категория «${name}» уже существует`);
    }
    const created = await prisma.category.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
      },
    });
    return {
      id: created.id,
      name: created.name,
      description: created.description,
      questionCount: 0,
      questions: [],
    };
  }

  static async updateCategory(
    id: string,
    data: { name?: string; description?: string | null }
  ): Promise<CategoryDTO> {
    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.description !== undefined
          ? { description: data.description?.trim() || null }
          : {}),
      },
      include: { _count: { select: { questions: true } } },
    });
    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      questionCount: updated._count.questions,
    };
  }

  static async deleteCategory(id: string): Promise<void> {
    const questions = await prisma.question.findMany({ where: { categoryId: id } });
    for (const q of questions) {
      if (q.imageUrl) {
        await UploadService.deleteByUrl(q.imageUrl);
      }
    }
    await prisma.category.delete({ where: { id } });
  }

  static async listQuestions(categoryId?: string): Promise<QuestionWithAnswer[]> {
    const rows = await prisma.question.findMany({
      where: categoryId ? { categoryId } : undefined,
      include: { category: true },
      orderBy: [{ category: { name: 'asc' } }, { difficulty: 'asc' }, { value: 'asc' }],
    });

    return rows.map((q) => ({
      id: q.id,
      categoryId: q.categoryId,
      categoryName: q.category.name,
      text: q.text,
      answer: q.answer,
      value: q.value,
      difficulty: q.difficulty,
      imageUrl: q.imageUrl,
      explanation: q.explanation,
      roundHint: q.roundHint,
    }));
  }

  static async createQuestion(input: {
    categoryId: string;
    text: string;
    answer: string;
    value: number;
    difficulty: number;
    imageUrl?: string | null;
    explanation?: string | null;
    roundHint: number;
  }): Promise<QuestionWithAnswer> {
    const q = await prisma.question.create({
      data: {
        categoryId: input.categoryId,
        text: input.text.trim(),
        answer: input.answer.trim(),
        value: input.value,
        difficulty: input.difficulty,
        imageUrl: input.imageUrl || null,
        explanation: input.explanation?.trim() || null,
        roundHint: input.roundHint,
      },
      include: { category: true },
    });

    return {
      id: q.id,
      categoryId: q.categoryId,
      categoryName: q.category.name,
      text: q.text,
      answer: q.answer,
      value: q.value,
      difficulty: q.difficulty,
      imageUrl: q.imageUrl,
      explanation: q.explanation,
      roundHint: q.roundHint,
    };
  }

  static async updateQuestion(
    id: string,
    input: Partial<{
      categoryId: string;
      text: string;
      answer: string;
      value: number;
      difficulty: number;
      imageUrl: string | null;
      explanation: string | null;
      roundHint: number;
    }>
  ): Promise<QuestionWithAnswer> {
    const existing = await prisma.question.findUnique({ where: { id } });
    if (!existing) {
      throw new Error('Вопрос не найден');
    }

    // Если изображение заменено или удалено — очищаем старый файл
    if (
      input.imageUrl !== undefined &&
      existing.imageUrl &&
      existing.imageUrl !== input.imageUrl
    ) {
      await UploadService.deleteByUrl(existing.imageUrl);
    }

    const q = await prisma.question.update({
      where: { id },
      data: {
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.text !== undefined ? { text: input.text.trim() } : {}),
        ...(input.answer !== undefined ? { answer: input.answer.trim() } : {}),
        ...(input.value !== undefined ? { value: input.value } : {}),
        ...(input.difficulty !== undefined ? { difficulty: input.difficulty } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl || null } : {}),
        ...(input.explanation !== undefined
          ? { explanation: input.explanation?.trim() || null }
          : {}),
        ...(input.roundHint !== undefined ? { roundHint: input.roundHint } : {}),
      },
      include: { category: true },
    });

    return {
      id: q.id,
      categoryId: q.categoryId,
      categoryName: q.category.name,
      text: q.text,
      answer: q.answer,
      value: q.value,
      difficulty: q.difficulty,
      imageUrl: q.imageUrl,
      explanation: q.explanation,
      roundHint: q.roundHint,
    };
  }

  static async deleteQuestion(id: string): Promise<void> {
    const existing = await prisma.question.findUnique({ where: { id } });
    if (existing?.imageUrl) {
      await UploadService.deleteByUrl(existing.imageUrl);
    }
    await prisma.question.delete({ where: { id } });
  }

  static async getPoolsForCategoryIds(categoryIds: string[]): Promise<CategoryQuestionPool[]> {
    const cats = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
      include: {
        questions: {
          orderBy: [{ difficulty: 'asc' }, { value: 'asc' }],
        },
      },
    });

    return cats.map((cat) => ({
      id: cat.id,
      name: cat.name,
      description: cat.description,
      questions: cat.questions.map((q) => ({
        id: q.id,
        categoryId: q.categoryId,
        categoryName: cat.name,
        text: q.text,
        answer: q.answer,
        value: q.value,
        difficulty: q.difficulty,
        imageUrl: q.imageUrl,
        explanation: q.explanation,
        roundHint: q.roundHint,
      })),
    }));
  }

  static async exportLibrary() {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        questions: {
          orderBy: [{ difficulty: 'asc' }, { value: 'asc' }],
        },
      },
    });

    return {
      exportedAt: new Date().toISOString(),
      version: 1,
      categories: categories.map((c) => ({
        name: c.name,
        description: c.description,
        questions: c.questions.map((q) => ({
          text: q.text,
          answer: q.answer,
          value: q.value,
          difficulty: q.difficulty,
          imageUrl: q.imageUrl,
          explanation: q.explanation,
          roundHint: q.roundHint,
        })),
      })),
    };
  }

  static async importLibrary(data: {
    categories: {
      name: string;
      description?: string | null;
      questions: {
        text: string;
        answer: string;
        value: number;
        difficulty: number;
        imageUrl?: string | null;
        explanation?: string | null;
        roundHint: number;
      }[];
    }[];
  }): Promise<{ importedCategories: number; importedQuestions: number }> {
    let importedCategories = 0;
    let importedQuestions = 0;

    for (const cat of data.categories) {
      let existing = await prisma.category.findUnique({ where: { name: cat.name.trim() } });
      if (!existing) {
        existing = await prisma.category.create({
          data: {
            name: cat.name.trim(),
            description: cat.description?.trim() || null,
          },
        });
        importedCategories += 1;
      }

      for (const q of cat.questions) {
        const dup = await prisma.question.findFirst({
          where: { categoryId: existing.id, text: q.text.trim() },
        });
        if (dup) continue;

        await prisma.question.create({
          data: {
            categoryId: existing.id,
            text: q.text.trim(),
            answer: q.answer.trim(),
            value: q.value,
            difficulty: q.difficulty,
            imageUrl: q.imageUrl || null,
            explanation: q.explanation?.trim() || null,
            roundHint: q.roundHint,
          },
        });
        importedQuestions += 1;
      }
    }

    return { importedCategories, importedQuestions };
  }
}
