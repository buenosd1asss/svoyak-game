import { PrismaClient } from '@prisma/client';
import { CATEGORIES_TO_REPLACE_V6, SEED_CATEGORIES } from './seedData';

const prisma = new PrismaClient();

async function main() {
  console.log('Начинаю проверку и обновление базы данных «СВОЯК» (пакет v6)...');

  // Маркер нового пакета общих знаний v6 — «Как это устроено»
  const v6Marker = await prisma.category.findUnique({
    where: { name: 'Как это устроено' },
  });

  if (!v6Marker) {
    console.log('Применяю обновление v6: заменяю только 17 указанных категорий (пользовательские не трогаю)...');
    const deleted = await prisma.category.deleteMany({
      where: {
        name: { in: CATEGORIES_TO_REPLACE_V6 },
      },
    });
    console.log(`Удалено старых категорий для замены: ${deleted.count}`);
  }

  let createdCategories = 0;
  let createdQuestions = 0;

  for (const cat of SEED_CATEGORIES) {
    const existing = await prisma.category.findUnique({
      where: { name: cat.name },
      include: { questions: true },
    });

    if (existing) {
      if (existing.questions.length === 0) {
        await prisma.question.createMany({
          data: cat.questions.map((q) => ({
            categoryId: existing.id,
            text: q.text,
            answer: q.answer,
            value: q.value,
            difficulty: q.difficulty,
            imageUrl: q.imageUrl ?? null,
            explanation: q.explanation ?? null,
            roundHint: q.roundHint,
          })),
        });
        createdQuestions += cat.questions.length;
      }
      continue;
    }

    await prisma.category.create({
      data: {
        name: cat.name,
        description: cat.description,
        questions: {
          create: cat.questions.map((q) => ({
            text: q.text,
            answer: q.answer,
            value: q.value,
            difficulty: q.difficulty,
            imageUrl: q.imageUrl ?? null,
            explanation: q.explanation ?? null,
            roundHint: q.roundHint,
          })),
        },
      },
    });
    createdCategories += 1;
    createdQuestions += cat.questions.length;
  }

  console.log(
    `Готово! Добавлено категорий: ${createdCategories}, вопросов: ${createdQuestions}.`
  );
}

main()
  .catch((err) => {
    console.error('Ошибка при наполнении БД:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
