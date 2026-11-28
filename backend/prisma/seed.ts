import { PrismaClient } from '@prisma/client';
import { PREVIOUS_DEFAULT_CATEGORY_NAMES, SEED_CATEGORIES } from './seedData';

const prisma = new PrismaClient();

async function main() {
  console.log('Начинаю обновление базы данных «СВОЯК» (мега-пакет из 5 выпусков Коваля)...');

  // Маркер мега-пакета из 5 выпусков — категория «Не пельмени!»
  const megaPackMarker = await prisma.category.findUnique({
    where: { name: 'Эффект Манделы' },
  });

  if (!megaPackMarker) {
    console.log('Обновляю стандартные категории на мега-пакет из 5 выпусков Свояка...');
    await prisma.category.deleteMany({
      where: {
        name: { in: PREVIOUS_DEFAULT_CATEGORY_NAMES },
      },
    });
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
            explanation: q.explanation,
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
            explanation: q.explanation,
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
