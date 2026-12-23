import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { fakeMidi, tap } from './midi';

const URL = 'http://localhost:4174/e2e/progress/index.html';
const DAY = 24 * 60 * 60 * 1000;
const mark = (page: Page, id: string) => expect(page.locator(`[data-lesson="${id}"]`));

async function exportFile(page: Page, button = page.getByRole('button', { name: 'Сохранить в файл' }).last()) {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return { name: download.suggestedFilename(), data: JSON.parse(await readFile(await download.path(), 'utf8')) };
}

test('отметки уроков и результат песни переживают перезагрузку', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  await expect(page.getByText('Прогресса пока нет')).toBeVisible();
  await page.getByRole('button', { name: 'Пройти a' }).click();
  await page.getByRole('button', { name: 'Пропустить b' }).click();
  await page.getByRole('button', { name: 'Сыграть песню' }).click();
  await page.getByRole('button', { name: 'Сыграть песню' }).click();
  await expect(page.getByText('84% ×2')).toBeVisible();

  await page.reload();
  await mark(page, 'a').toHaveAttribute('data-mark', 'passed');
  await mark(page, 'b').toHaveAttribute('data-mark', 'skipped');
  await mark(page, 'c').toHaveAttribute('data-mark', 'new');
  await expect(page.getByText('84% ×2')).toBeVisible();
  await expect(page.getByText('Уроков пройдено: 1, пропущено: 1. Песен сыграно: 1.')).toBeVisible();
  await expect(page.getByText('В файл ещё не сохранялся.')).toBeVisible();

  // Пропуск не портит пройденный урок, а пропущенный можно пройти.
  await page.getByRole('button', { name: 'Пропустить a' }).click();
  await page.getByRole('button', { name: 'Пройти b' }).click();
  await mark(page, 'b').toHaveAttribute('data-mark', 'passed');
  await mark(page, 'a').toHaveAttribute('data-mark', 'passed');
  await page.screenshot({ path: 'test-results/progress-panel.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('вторая вкладка видит изменение сразу', async ({ page, context }) => {
  await page.goto(URL);
  const other = await context.newPage();
  await other.goto(URL);
  await page.getByRole('button', { name: 'Пропустить c' }).click();
  await mark(other, 'c').toHaveAttribute('data-mark', 'skipped');
});

test('экспорт и импорт: прогресс и настройки переносятся в пустой браузер, ничего не стирая', async ({ page, browser }) => {
  await page.goto(URL);
  await page.evaluate(() => localStorage.setItem('piano-piano/settings', JSON.stringify({ common: { speed: 65 }, songs: { ode: { hands: 'both' } } })));
  await page.getByRole('button', { name: 'Пройти a' }).click();
  await page.getByRole('button', { name: 'Пропустить b' }).click();
  await page.getByRole('button', { name: 'Сыграть песню' }).click();
  const file = await exportFile(page);
  expect(file.name).toMatch(/^piano-piano-\d{4}-\d{2}-\d{2}\.json$/);
  expect(file.data).toMatchObject({ app: 'piano-piano', version: 1, settings: { common: { speed: 65 }, songs: { ode: { hands: 'both' } } } });
  await expect(page.getByText(/✓ Сохранён в файл/)).toBeVisible();

  // Новый браузер: пусто, а урок b здесь уже пройден.
  const fresh = await (await browser.newContext()).newPage();
  await fresh.goto(URL);
  await fresh.getByRole('button', { name: 'Пройти b' }).click();
  await fresh.getByLabel('Файл с прогрессом').setInputFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file.data)) });
  await expect(fresh.getByText('Загружено из файла: уроков 2, песен 1. Настройки тоже взяты из файла.')).toBeVisible();
  await mark(fresh, 'a').toHaveAttribute('data-mark', 'passed');
  await mark(fresh, 'b').toHaveAttribute('data-mark', 'passed');
  await expect(fresh.getByText('84% ×1')).toBeVisible();
  expect(await fresh.evaluate(() => JSON.parse(localStorage.getItem('piano-piano/settings')!).songs.ode.hands)).toBe('both');
  await fresh.reload();
  await mark(fresh, 'a').toHaveAttribute('data-mark', 'passed');
  await fresh.context().close();
});

test('чужой и испорченный файл не трогают прогресс', async ({ page }) => {
  await page.goto(URL);
  await page.getByRole('button', { name: 'Пройти a' }).click();
  const input = page.getByLabel('Файл с прогрессом');
  await input.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(page.getByText('Это файл не из Piano Piano.')).toBeVisible();
  await input.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('не json') });
  await expect(page.getByText('Этот файл не читается.')).toBeVisible();
  await mark(page, 'a').toHaveAttribute('data-mark', 'passed');
});

test('напоминание об экспорте: через неделю, «Позже» откладывает, экспорт убирает', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-01T10:00:00') });
  await page.goto(URL);
  await page.getByRole('button', { name: 'Пройти a' }).click();
  await mark(page, 'a').toHaveAttribute('data-mark', 'passed');
  const reminder = page.getByRole('note');
  await expect(reminder).toHaveCount(0);

  await page.clock.fastForward(6 * DAY);
  await page.reload();
  await mark(page, 'a').toHaveAttribute('data-mark', 'passed');
  await expect(reminder).toHaveCount(0);

  await page.clock.fastForward(2 * DAY);
  await page.reload();
  await expect(reminder).toContainText('Сохрани прогресс в файл.');
  await page.screenshot({ path: 'test-results/progress-reminder.png', fullPage: true });
  await reminder.getByRole('button', { name: 'Позже' }).click();
  await expect(reminder).toHaveCount(0);
  await page.reload();
  await mark(page, 'a').toHaveAttribute('data-mark', 'passed');
  await expect(reminder).toHaveCount(0);

  await page.clock.fastForward(4 * DAY);
  await page.reload();
  await exportFile(page, reminder.getByRole('button', { name: 'Сохранить в файл' }));
  await expect(reminder).toHaveCount(0);

  // Нового прогресса нет: не напоминаем и через месяц. Появился: напоминаем через неделю после экспорта.
  await page.clock.fastForward(30 * DAY);
  await page.reload();
  await mark(page, 'a').toHaveAttribute('data-mark', 'passed');
  await expect(reminder).toHaveCount(0);
  await page.getByRole('button', { name: 'Пройти b' }).click();
  await mark(page, 'b').toHaveAttribute('data-mark', 'passed');
  await page.reload();
  await expect(reminder).toBeVisible();
});

test('установка: манифест и значки на месте, кнопка появляется, когда браузер готов', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifestUrl = new globalThis.URL(href!, page.url());
  const manifest = await (await request.get(manifestUrl.href)).json();
  expect(manifest).toMatchObject({ name: 'Piano Piano', display: 'standalone', start_url: '.' });
  for (const icon of manifest.icons) expect((await request.get(new globalThis.URL(icon.src, manifestUrl).href)).headers()['content-type']).toBe('image/png');

  await page.goto(URL);
  await expect(page.getByText('Нажми значок установки справа в адресной строке Chrome.')).toBeVisible();
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => ({ outcome: 'accepted' }) });
    window.dispatchEvent(event);
  });
  await page.getByRole('button', { name: 'Установить приложение' }).click();
  await expect(page.getByText('✓ Приложение установлено.')).toBeVisible();
});

test('сыгранная целиком песня попадает в прогресс', async ({ page }) => {
  await fakeMidi(page);
  await page.goto('/#/songs');
  await page.getByRole('button', { name: 'Играть: Ода к радости' }).click();
  await expect(page.getByText('Сыграй Ми (E)')).toBeVisible();
  const now = () => page.locator('[data-state="now"]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-midi'))));
  for (let i = 0; i < 80; i++) {
    const keys = await now();
    if (!keys.length) break;
    for (const k of keys) await tap(page, k);
  }
  await expect(page.getByRole('heading', { name: 'Ода к радости: итог' })).toBeVisible({ timeout: 10_000 });
  const saved = () => page.evaluate(() => new Promise((done) => {
    const open = indexedDB.open('piano-piano');
    open.onsuccess = () => {
      const get = open.result.transaction('kv').objectStore('kv').get('progress');
      get.onsuccess = () => done(get.result);
    };
  }));
  await expect.poll(saved).toMatchObject({ songs: { 'ode-to-joy': { plays: 1, best: { percent: 100, stars: 3, mode: 'wait', hands: 'right' } } } });
});
