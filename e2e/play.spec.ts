import { expect, test, type Page } from '@playwright/test';
import { fakeMidi, plug, tap } from './midi';

const now = (page: Page) => page.locator('[data-state="now"]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-midi'))));

/** Главная → песня. */
async function open(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fakeMidi(page);
  await page.goto('/#/songs');
  await page.getByRole('button', { name: 'Играть: Ода к радости' }).click();
  await expect(page.getByText('Сыграй Ми (E)')).toBeVisible();
  return errors;
}
/** Меняет настройки через паузу и начинает заново. */
async function setup(page: Page, ...labels: string[]): Promise<void> {
  await page.getByRole('button', { name: 'Пауза' }).click();
  for (const l of labels) await page.getByRole('dialog').getByText(l, { exact: true }).click();
  await page.getByRole('button', { name: 'Начать' }).click();
}

test('«Жду тебя»: песня от начала до трёх звёзд, без ложных ошибок', async ({ page }) => {
  const errors = await open(page);
  await page.screenshot({ path: 'test-results/play-start.png' });
  for (let i = 0; i < 80; i++) {
    const keys = await now(page);
    if (!keys.length) break;
    for (const k of keys) await tap(page, k);
    await expect(page.locator('.strip.bad')).toHaveCount(0);
  }
  await expect(page.getByRole('heading', { name: 'Ода к радости: итог' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('img', { name: 'Три звезды из трёх' })).toBeVisible();
  await expect(page.getByText('100%')).toBeVisible();
  await page.screenshot({ path: 'test-results/play-result.png' });
  await page.getByRole('button', { name: 'К песням' }).click();
  await expect(page.locator('.cover-card').getByRole('img', { name: 'Три звезды из трёх' })).toBeVisible();
  await expect(page.getByText('Звёзд 3 из 6')).toBeVisible();
  expect(errors).toEqual([]);
});

test('промах назван, верная нота ведёт дальше, итог помнит такт', async ({ page }) => {
  await open(page);
  await tap(page, 67);
  await expect(page.getByText('Нужна Ми (E), ты нажал Соль (G)')).toBeVisible();
  await expect(page.locator('.key.bad')).toHaveAttribute('data-midi', '67');
  await tap(page, 64);
  await expect(page.locator('[data-id="right-0"]')).toHaveClass(/fixed/);
  await expect(page.locator('.strip.bad')).toHaveCount(0);
});

test('обе руки: аккорд из двух нот принимается, вид переключается на ходу', async ({ page }) => {
  await open(page);
  await setup(page, 'Обе');
  expect(await now(page)).toEqual([48, 64]);
  await tap(page, 48);
  await tap(page, 64);
  await expect(page.locator('[data-id="left-0"]')).toHaveAttribute('data-state', 'hit');
  await page.getByRole('button', { name: 'Показать падающие ноты' }).click();
  await expect(page.locator('.block.now')).toHaveAttribute('data-id', 'right-1');
  await page.screenshot({ path: 'test-results/play-falling.png' });
});

test('послушать песню: ноты звучат и подсвечены, играть не нужно', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    Object.assign(window, { started: 0 });
    AudioBufferSourceNode.prototype.start = function (...a) {
      (window as unknown as { started: number }).started++;
      return start.apply(this, a);
    };
  });
  await open(page);
  await page.getByRole('button', { name: 'Пауза' }).click();
  await page.getByRole('button', { name: 'Послушать песню' }).click();
  await expect(page.locator('.strip')).toContainText('Слушай');
  await expect(page.locator('.key.now[data-midi="65"]')).toBeVisible({ timeout: 5000 });
  expect(await page.evaluate(() => (window as unknown as { started: number }).started)).toBeGreaterThan(5);
  await page.getByRole('button', { name: 'Пауза' }).click();
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await expect(page.locator('.strip')).toContainText('Слушай');
});

test('фрагмент идёт по кругу', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Пауза' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Выбрать', { exact: false }).click();
  await dialog.screenshot({ path: 'test-results/play-pause.png' });
  await page.getByRole('button', { name: 'Начать' }).click();
  const first = (await page.locator('[data-state="now"]').getAttribute('data-id'))!;
  for (let i = 0; i < 40; i++) {
    // Сначала ноты, потом круг: иначе новый круг может начаться между проверкой и нажатием, и робот сыграет в нём первую ноту.
    const keys = await now(page);
    if (await page.getByText('круг 2').isVisible()) break;
    for (const k of keys) await tap(page, k);
    await page.waitForTimeout(150);
  }
  await expect(page.getByText('круг 2')).toBeVisible();
  await expect(page.locator('[data-state="now"]')).toHaveAttribute('data-id', first);
});

test('клавиатура отключилась: пауза, после возвращения с того же места', async ({ page }) => {
  await open(page);
  await tap(page, 64);
  await plug(page, false);
  await expect(page.getByRole('dialog')).toBeVisible();
  await plug(page, true);
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await expect(page.locator('[data-id="right-1"]')).toHaveAttribute('data-state', 'now');
});

for (const bpm of [80, 150]) test(`«В темпе» ${bpm}: отсчёт, ровная игра почти вся вовремя, пропуск отмечен`, async ({ page }) => {
  test.setTimeout(60_000);
  const errors = await open(page);
  await page.getByRole('button', { name: 'Пауза' }).click();
  await page.getByRole('dialog').getByText('В темпе', { exact: true }).click();
  await page.getByRole('slider', { name: 'Темп' }).fill(String(bpm));
  await page.getByRole('button', { name: 'Начать' }).click();
  await expect(page.locator('.count-in')).toBeVisible();
  await expect(page.locator('.speed')).toHaveText(`Темп ${bpm}`);
  await page.screenshot({ path: 'test-results/play-count.png' });
  // Робот жмёт, когда нота доехала до линии. Вторую пропускает, на десятой проверка кончается.
  const seen = await page.evaluate(() => new Promise<string[]>((done) => {
    const moving = document.querySelector('.staff .note')!.parentElement!;
    const played = new Set<string>();
    const strips = new Set<string>();
    const frame = (): void => {
      const beat = -Number(/translate\((-?[\d.]+)/.exec(moving.getAttribute('transform') ?? '')?.[1] ?? 0) / 118;
      strips.add(document.querySelector('.strip strong')!.textContent!);
      if (!document.querySelector('.count-in')) for (const el of document.querySelectorAll<HTMLElement>('.note.right')) {
        const id = el.dataset.id!;
        if (played.has(id) || Number(el.dataset.beat) > beat) continue;
        played.add(id);
        if (id === 'right-1') continue;
        const midi = Number(el.dataset.midi);
        const w = window as unknown as { send(...x: number[]): void };
        w.send(0x90, midi, 80);
        setTimeout(() => w.send(0x80, midi, 0), 200);
      }
      if (played.size >= 10) setTimeout(() => done([...strips]), 700);
      else requestAnimationFrame(frame);
    };
    frame();
  }));
  expect(seen).toContain('Верно');
  expect(seen).toContain('Пропуск');
  expect(seen.join()).not.toContain('нажал');
  await expect(page.locator('.note.hit')).toHaveCount(9);
  await expect(page.locator('.note.missed').first()).toHaveAttribute('data-id', 'right-1');
  await page.screenshot({ path: `test-results/play-tempo-${bpm}.png` });
  expect(errors).toEqual([]);
});
