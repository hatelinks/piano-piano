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
  await page.goto('/');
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
  await page.goto('/');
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
