import { PrismaClient } from '@prisma/client';
import { PREVIOUS_DEFAULT_CATEGORY_NAMES, SEED_CATEGORIES } from './seedData';

const prisma = new PrismaClient();

async function main() {
  console.log('Начинаю проверку и обновление базы данных «СВОЯК» (28 категорий)...');

  // 1. Удаляем категории с битой кодировкой (если PowerShell ранее пересохранил файл в CP1251)
  const deletedMojibake = await prisma.category.deleteMany({
    where: {
      OR: [
        { name: { contains: 'Р°' } },
        { name: { contains: 'Рµ' } },
        { name: { contains: 'Рѕ' } },
        { name: { contains: 'С‚' } },
        { name: { contains: 'Рё' } },
      ],
    },
  });

  if (deletedMojibake.count > 0) {
    console.log(`Удалено категорий с битой кодировкой: ${deletedMojibake.count}`);
  }

  // 2. Маркер актуального пакета из 6 выпусков — «Эффект Манделы»
  const ep6Marker = await prisma.category.findUnique({
    where: { name: 'Отношения, свидания и этикет' },
  });

  if (!ep6Marker) {
    console.log('Обновляю стандартные категории на полный пакет из 6 выпусков Свояка...');
    await prisma.category.deleteMany({
      where: {
        name: { in: PREVIOUS_DEFAULT_CATEGORY_NAMES },
      },
    });
  }

  // Обновляем «Мемы и интернет», если там ещё старые мемы
  const freshMemes = await prisma.question.findFirst({
    where: { answer: 'Закулисье (The Backrooms)' },
  });
  if (!freshMemes) {
    await prisma.category.deleteMany({ where: { name: 'Мемы и интернет' } });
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
