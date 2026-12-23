import { expect, test, type Page } from '@playwright/test';
import { fakeMidi, midiAllowed, tap } from './midi';

const LESSON = '/#/courses/first-three-notes';
const h1 = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

/** «Жду тебя»: играет то, что подсвечено, до экрана итога. */
async function playAll(page: Page): Promise<void> {
  const target = page.locator('.staff [data-state=now]').first();
  const result = page.getByRole('button', { name: 'Сыграть ещё раз' });
  let last = '';
  while (!(await result.isVisible())) {
    const id = await target.getAttribute('data-id', { timeout: 200 }).catch(() => null);
    if (id && id !== last) {
      await tap(page, Number(await target.getAttribute('data-midi')));
      last = id;
    } else await page.waitForTimeout(20);
  }
}

test('урок по шагам: объяснение с анимацией, упражнение, «Назад» браузера', async ({ page }) => {
  await fakeMidi(page);
  await midiAllowed(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Первые три ноты' }).click();
  await page.screenshot({ path: 'test-results/lesson-start.png' });
  await page.getByRole('link', { name: 'Начать урок' }).click();
  await expect(h1(page, 'Где До (C)')).toBeFocused();
  await expect(page.locator('.lesson-animation')).toBeVisible();
  await page.screenshot({ path: 'test-results/lesson-explain.png' });
  await page.getByRole('button', { name: 'Дальше' }).click();
  await expect(h1(page, 'Четыре раза До (C)')).toBeVisible();
  await page.screenshot({ path: 'test-results/lesson-exercise.png' });
  await page.getByRole('button', { name: 'Играть', exact: true }).click();
  await expect(page.getByText('Сыграй До (C)')).toBeVisible();
  await page.getByRole('button', { name: 'Пауза' }).click();
  await expect(page.getByRole('group', { name: 'Рука' })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/lesson-pause.png' });
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await playAll(page);
  await page.screenshot({ path: 'test-results/lesson-result.png' });
  await page.getByRole('button', { name: 'Дальше' }).click();
  await expect(h1(page, 'Ре (D) и Ми (E)')).toBeVisible();
  await page.goBack();
  await expect(page.getByText('Сыграно, можно повторить')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Сыграно, можно повторить')).toBeVisible();
});

test('без упражнений урок не пройден, со всеми пройден; в «Песни» упражнения не попадают', async ({ page }) => {
  await fakeMidi(page);
  await midiAllowed(page);
  await page.goto(`${LESSON}/8`);
  await expect(h1(page, 'Почти всё')).toBeVisible();
  await expect(page.locator('.lesson-steps a')).toHaveCount(4);
  await page.screenshot({ path: 'test-results/lesson-left.png' });
  // Последнее упражнение идёт «В темпе»: отмечаем остальные сыгранными, а его играем в «Жду тебя».
  await page.evaluate(() => sessionStorage.setItem('piano-piano/played', '["first-three-notes-do","first-three-notes-steps","first-three-notes-long"]'));
  await page.reload();
  await page.getByRole('link', { name: 'Теперь в темпе' }).click();
  await page.getByRole('button', { name: 'Играть', exact: true }).click();
  await page.getByRole('button', { name: 'Пауза' }).click();
  await page.getByRole('button', { name: 'Жду тебя' }).click();
  await page.getByRole('button', { name: 'Начать' }).click();
  await playAll(page);
  await page.getByRole('button', { name: 'Дальше' }).click();
  await expect(h1(page, 'Урок пройден')).toBeVisible();
  await page.screenshot({ path: 'test-results/lesson-finish.png' });
  await page.getByRole('button', { name: 'Все уроки' }).click();
  await expect(page.getByRole('link', { name: 'Первые три ноты' })).toContainText('Пройден');
  await page.goto('/#/songs');
  await expect(page.getByText('Звёзд 0 из')).toBeVisible();
});

test('тест по желанию: сдан, урок пройден без шагов', async ({ page }) => {
  await fakeMidi(page);
  await midiAllowed(page);
  await page.goto(LESSON);
  await page.getByRole('link', { name: 'Пройти тест' }).click();
  await page.getByRole('button', { name: 'Играть', exact: true }).click();
  await page.getByRole('button', { name: 'Пауза' }).click();
  await page.getByRole('button', { name: 'Жду тебя' }).click();
  await page.getByRole('button', { name: 'Начать' }).click();
  await playAll(page);
  await expect(page.getByText('Тест сдан, урок пройден.')).toBeVisible();
  await page.screenshot({ path: 'test-results/lesson-test.png' });
  await page.getByRole('button', { name: 'К уроку' }).click();
  await expect(page.getByRole('status')).toContainText('Пройден');
});

test('без MIDI упражнение играется на экране; на телефоне ничего не вылезает', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'requestMIDIAccess', { value: undefined }));
  await page.setViewportSize({ width: 390, height: 844 });
  for (const at of ['', '/1', '/2', '/8', '/test']) {
    await page.goto(LESSON + at);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(100);
    await page.screenshot({ path: `test-results/lesson-phone${at.replace('/', '-')}.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.goto(`${LESSON}/2`);
  await page.getByRole('button', { name: 'Играть', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Chrome на Mac');
  await page.getByRole('button', { name: 'Играть на экране' }).click();
  await expect(page.getByText('Сыграй До (C)')).toBeVisible();
});
