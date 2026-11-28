import { test, expect } from '@playwright/test';

test.describe('СВОЯК — сквозной многопользовательский сценарий', () => {
  test('ведущий создает комнату, два игрока подключаются, играют вопрос и видят обновление счета', async ({
    browser,
  }) => {
    const hostContext = await browser.newContext();
    const p1Context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p2Context = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const hostPage = await hostContext.newPage();
    const p1Page = await p1Context.newPage();
    const p2Page = await p2Context.newPage();

    // 1. Ведущий создает комнату
    await hostPage.goto('/');
    await expect(hostPage.getByRole('heading', { name: 'СВОЯК' })).toBeVisible();
    await hostPage.getByRole('button', { name: /Создать игру/i }).click();
    await hostPage.waitForURL(/\/host\/[A-Z0-9]+/);

    const roomCode = hostPage.url().split('/host/')[1];
    expect(roomCode).toMatch(/^[A-Z0-9]{4,8}$/);

    // 2. Два игрока присоединяются по коду
    for (const [page, name] of [
      [p1Page, 'Алиса'],
      [p2Page, 'Боб'],
    ] as const) {
      await page.goto('/');
      await page.getByRole('button', { name: /Присоединиться к игре/i }).click();
      await page.getByPlaceholder(/A7K92F/i).fill(roomCode);
      await page.getByPlaceholder(/Введите ваше имя/i).fill(name);
      await page.getByRole('button', { name: /Войти в комнату/i }).click();
      await page.waitForURL(new RegExp(`/play/${roomCode}`));
    }

    // 3. Ведущий видит обоих игроков и запускает игру
    await expect(hostPage.getByText('Алиса')).toBeVisible();
    await expect(hostPage.getByText('Боб')).toBeVisible();
    await hostPage.getByRole('button', { name: /Начать игру/i }).click();

    // 4. Ведущий выбирает первую ячейку (100)
    await hostPage.locator('button.tv-cell').first().click();

    // 5. Игрок 1 нажимает кнопку ответа
    const p1Buzzer = p1Page.getByRole('button', { name: /ОТВЕТИТЬ!/i });
    await expect(p1Buzzer).toBeEnabled();
    await p1Buzzer.click();

    await expect(p1Page.getByText(/ВЫ ОТВЕЧАЕТЕ!/i)).toBeVisible();
    await expect(p2Page.getByText(/ИГРОК УЖЕ ОТВЕЧАЕТ/i)).toBeVisible();

    // 6. Ведущий засчитывает правильный ответ
    await hostPage.getByRole('button', { name: /^Правильно$/i }).click();

    // 7. Проверяем, что счет игрока 1 обновился
    await expect(p1Page.getByText('100')).toBeVisible();

    await hostContext.close();
    await p1Context.close();
    await p2Context.close();
  });
});
