import { expect, test } from '@playwright/test';
import { fakeMidi } from './midi';

const TABS = ['Курсы', 'Тренировки', 'Песни', 'Настройки'];

test('все разделы открываются, «Назад» браузера и перезагрузка возвращают на место', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Разделы' });
  for (const name of TABS) {
    await nav.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(nav.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
    await page.screenshot({ path: `test-results/menu-${TABS.indexOf(name)}.png` });
  }
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Песни' })).toBeVisible();
  await page.goBack();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Тренировки' })).toBeVisible();
});

test('песня: вход из «Песен», выход «Назад», после перезагрузки список песен', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fakeMidi(page);
  await page.goto('/#/songs');
  await page.getByRole('button', { name: 'Играть: Ода к радости' }).click();
  await expect(page.getByText('Сыграй Ми (E)')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Песни' })).toBeVisible();
  await page.goForward();
  await expect(page.getByText('Сыграй Ми (E)')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Песни' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('без MIDI песню можно играть на экране', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'requestMIDIAccess', { value: undefined }));
  await page.goto('/#/songs');
  await page.getByRole('button', { name: 'Играть: Ода к радости' }).click();
  await expect(page.getByRole('alert')).toContainText('Chrome на Mac');
  await page.getByRole('button', { name: 'Играть на экране' }).click();
  await expect(page.getByText('Сыграй Ми (E)')).toBeVisible();
});

test('проверка клавиатуры открывается из настроек и возвращает в меню', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Проверить клавиатуру' }).click();
  await page.getByRole('button', { name: 'В меню' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Настройки' })).toBeVisible();
});

test('на телефоне меню внизу и ничего не вылезает за край', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  for (const name of TABS) {
    await page.getByRole('navigation').getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await page.screenshot({ path: `test-results/menu-phone-${TABS.indexOf(name)}.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('уроки: открыт любой, пропуск отмечен отдельно и снимается, прогресс раздела меняется', async ({ page }) => {
  await page.goto('/#/courses');
  const right = page.getByRole('region', { name: 'Правая рука' });
  await expect(right).toContainText('Пройдено 0 из 4');
  await expect(page.getByRole('link', { name: 'Посадка и руки' })).toContainText('Следующий');
  await right.getByRole('link', { name: 'Фа и Соль' }).click();
  await page.getByRole('button', { name: 'Пропустить урок' }).click();
  await expect(page.getByRole('status')).toContainText('Пропущен');
  await page.screenshot({ path: 'test-results/lesson.png' });
  await page.getByRole('link', { name: 'Все уроки' }).click();
  await expect(right).toContainText('Пройдено 0 из 4, пропущено 1');
  await expect(right.getByRole('link', { name: 'Фа и Соль' })).toContainText('Пропущен');
  await page.reload();
  await expect(right).toContainText('Пройдено 0 из 4, пропущено 1');
  await page.screenshot({ path: 'test-results/courses.png' });
  await right.getByRole('link', { name: 'Фа и Соль' }).click();
  await page.getByRole('button', { name: 'Убрать отметку' }).click();
  await expect(page.getByRole('status')).toHaveText('Ещё не пройден');
});

test('после пропуска следующим становится другой урок', async ({ page }) => {
  await page.goto('/#/courses');
  await page.getByRole('link', { name: 'Посадка и руки' }).click();
  await page.getByRole('button', { name: 'Пропустить урок' }).click();
  await page.getByRole('link', { name: 'Все уроки' }).click();
  await expect(page.getByRole('link', { name: 'Клавиши и пальцы' })).toContainText('Следующий');
});

test('последний урок открыт сразу, соседний доступен со страницы урока', async ({ page }) => {
  await page.goto('/#/courses');
  await page.getByRole('link', { name: 'Симфония №40' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Симфония №40' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Соседние уроки' }).getByRole('link', { name: 'Руки по очереди' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Руки по очереди' })).toBeVisible();
});

test('вкладка «Ноты» открыта: песня целиком, названия по желанию', async ({ page }) => {
  await page.goto('/#/songs');
  await page.getByRole('button', { name: 'Ноты', exact: true }).click();
  await page.screenshot({ path: 'test-results/songs-notes.png' });
  await page.getByRole('link', { name: 'Открыть ноты: Ода к радости' }).click();
  await expect(page.getByRole('img', { name: 'Такты 15–16' })).toBeAttached();
  const total = await page.locator('.sheet .note').count();
  expect(new Set(await page.locator('.sheet .note').evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))).size).toBe(total);
  await expect(page.locator('.sheet').getByText('Соль').first()).toBeHidden();
  await page.getByLabel('Названия нот').check();
  await expect(page.locator('.sheet').getByText('Соль').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/sheet.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('img', { name: 'Такт 16', exact: true })).toBeAttached();
  await page.screenshot({ path: 'test-results/sheet-phone.png' });
});
