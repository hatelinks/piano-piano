import { expect, test, type Page } from '@playwright/test';

const open = (page: Page, query: string) => page.goto(`http://localhost:4174/e2e/play/index.html?${query}`);
const pressed = (page: Page, name: string) => expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');

test('настройки песни переживают перезагрузку и не меняют другие песни', async ({ page }) => {
  await open(page, 'screen=pause&song=ode');
  await expect(page.getByText('Сейчас общие настройки')).toBeVisible();
  await page.getByRole('button', { name: 'Падающие ноты' }).click();
  await page.getByRole('slider', { name: 'Темп' }).fill('65');
  await page.getByRole('slider', { name: 'Громкость песни' }).fill('0');
  await page.reload();
  await pressed(page, 'Падающие ноты');
  await expect(page.getByRole('slider', { name: 'Темп' })).toHaveValue('65');

  await open(page, 'screen=pause&song=other');
  await pressed(page, 'Нотный стан');
  await expect(page.getByRole('slider', { name: 'Темп' })).toHaveValue('80');
  // Громкость общая.
  await expect(page.getByRole('slider', { name: 'Громкость песни' })).toHaveValue('0');
});

test('«Сделать общими» и «Вернуть общие»', async ({ page }) => {
  await open(page, 'screen=pause&song=ode');
  await page.getByRole('button', { name: 'Строго', exact: true }).click();
  await page.getByRole('button', { name: 'Сделать общими' }).click();
  await expect(page.getByText('Сейчас общие настройки')).toBeVisible();
  await open(page, 'screen=pause&song=other');
  await pressed(page, 'Строго');
  await page.getByRole('button', { name: 'Мягко' }).click();
  await page.getByRole('button', { name: 'Вернуть общие' }).click();
  await pressed(page, 'Строго');
});

test('другой режим, рука или фрагмент начинают проход заново', async ({ page }) => {
  await open(page, 'screen=pause');
  await expect(page.getByRole('button', { name: 'Продолжить' })).toBeFocused();
  await page.getByRole('button', { name: 'Выбрать…' }).click();
  await pressed(page, 'Такты 3–4');
  await page.getByLabel('С такта').selectOption('6');
  await pressed(page, 'Такт 6');
  await page.getByLabel('по такт').selectOption('8');
  await pressed(page, 'Такты 6–8');
  await page.screenshot({ path: 'test-results/pause.png' });
  await page.getByRole('button', { name: 'Начать' }).click();
  await expect(page.locator('output')).toHaveText('заново');
});

test('выбор вернули обратно: можно продолжить, в том числе по Esc', async ({ page }) => {
  await open(page, 'screen=pause');
  await page.getByRole('button', { name: 'В темпе' }).click();
  await expect(page.getByRole('button', { name: 'Начать' })).toBeVisible();
  await page.getByRole('button', { name: 'Жду тебя' }).click();
  await expect(page.getByRole('button', { name: 'Продолжить' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('output')).toHaveText('продолжить');
});

test('без хранилища браузера настройки всё равно меняются', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('SecurityError'); } }));
  await open(page, 'screen=pause');
  await page.getByRole('button', { name: 'Левая' }).click();
  await page.getByRole('button', { name: 'Скрыть' }).click();
  await pressed(page, 'Левая');
  await pressed(page, 'Скрыть');
  expect(errors).toEqual([]);
});

test('итог: числа, трудные такты и повтор', async ({ page }) => {
  await open(page, 'screen=result');
  await expect(page.getByRole('img', { name: 'Две звезды из трёх' })).toBeVisible();
  await expect(page.getByText('28 из 30')).toBeVisible();
  await expect(page.getByText('в тактах 4 и 7')).toBeVisible();
  await expect(page.getByText('Нужна была Ре (D), прозвучала Ми (E)')).toBeVisible();
  await page.screenshot({ path: 'test-results/result.png' });
  await page.getByRole('button', { name: 'Повторить такт 7 в темпе 60' }).click();
  await expect(page.locator('output')).toHaveText('повтор 7-7 на 60');
});

test('чистая игра в «Жду тебя»: без ритма и трудных тактов', async ({ page }) => {
  await open(page, 'screen=perfect');
  await expect(page.getByText('100%')).toBeVisible();
  await expect(page.getByText('вовремя')).toHaveCount(0);
  await expect(page.getByText('Трудных тактов нет')).toBeVisible();
  await page.screenshot({ path: 'test-results/perfect.png' });
});

for (const [name, width, height] of [['ноутбук', 1280, 720], ['телефон', 390, 844]] as const) {
  test(`панели помещаются по ширине: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const screen of ['pause', 'result']) {
      await open(page, `screen=${screen}`);
      const box = page.locator(screen === 'pause' ? 'dialog' : 'main');
      await expect(box).toBeVisible();
      await page.screenshot({ path: `test-results/${screen}-${width}.png` });
      const extra = () => box.evaluate((e) => e.scrollWidth - e.clientWidth);
      expect(await extra()).toBeLessThanOrEqual(0);
      if (width === 1280) expect(await box.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
      // Шрифт на другом устройстве может быть шире.
      await page.addStyleTag({ content: '* { letter-spacing: .09em; }' });
      await page.screenshot({ path: `test-results/${screen}-${width}-broad.png` });
      expect(await extra()).toBeLessThanOrEqual(0);
    }
  });
}

test('темп: по одному удару, быстрее обычного, в границах', async ({ page }) => {
  await open(page, 'screen=pause');
  const tempo = page.getByRole('slider', { name: 'Темп' });
  await expect(page.getByText('80 ударов в минуту')).toBeVisible();
  await page.getByRole('button', { name: 'Быстрее' }).click();
  await expect(page.getByText('81 удар в минуту')).toBeVisible();
  await page.getByRole('button', { name: 'Медленнее' }).click();
  await expect(tempo).toHaveValue('80');
  await tempo.fill('150');
  await expect(page.getByRole('button', { name: 'Быстрее' })).toBeDisabled();
  await page.reload();
  await expect(tempo).toHaveValue('150');
  // Темп не начинает проход заново.
  await expect(page.getByRole('button', { name: 'Продолжить' })).toBeVisible();
});

test('темп, сохранённый раньше как скорость, остаётся', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('piano-piano/settings', '{"common":{"speed":70},"songs":{}}'));
  await open(page, 'screen=pause');
  await expect(page.getByText('70 ударов в минуту')).toBeVisible();
});

test('с паузы можно выйти к песням', async ({ page }) => {
  await open(page, 'screen=pause');
  await page.getByRole('button', { name: 'К песням' }).click();
  await expect(page.locator('output')).toHaveText('песни');
});
