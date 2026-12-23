import { expect, test, type Page } from '@playwright/test';

const open = (page: Page, animation: string) => page.goto(`http://localhost:4174/e2e/animations/index.html?animation=${animation}`);
const ALL = ['posture', 'hand-shape', 'finger-numbers', 'finger-numbers-right', 'finger-keys', 'finger-keys-left', 'finger-keys-black', 'finger-keys-down', 'key-groups', 'rhythm-long', 'rhythm-rest', 'rhythm-eighths', 'hands-turns'];

for (const animation of ALL) {
  test(`${animation}: сама доходит до конца и останавливается, сеть не нужна`, async ({ page, context }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.install();
    await open(page, animation);
    await expect(page.getByRole('button', { name: 'Пауза' })).toBeVisible();
    await context.setOffline(true);
    const again = page.getByRole('button', { name: 'Ещё раз' });
    for (let i = 0; i < 90 && !(await again.isVisible()); i++) await page.clock.runFor(1000);
    await expect(again).toBeVisible();
    await expect(page.getByRole('button', { name: 'Следующий шаг' })).toBeDisabled();
    await again.click();
    await expect(page.getByText(/^1 из/)).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('пауза останавливает, кнопки листают по шагам', async ({ page }) => {
  await page.clock.install();
  await open(page, 'finger-keys');
  await page.getByRole('button', { name: 'Пауза' }).click();
  await page.clock.runFor(20_000);
  await expect(page.getByText('1 из 5')).toBeVisible();
  await page.getByRole('button', { name: 'Следующий шаг' }).click();
  await page.clock.runFor(20_000);
  await expect(page.getByText('1, большой: До (C).')).toBeVisible();
  await expect(page.locator('[data-midi="60"]')).toHaveClass(/now/);
  await page.getByRole('button', { name: 'Следующий шаг' }).click();
  await expect(page.locator('[data-midi="62"]')).toHaveClass(/now/);
  await expect(page.locator('[data-active="2"]')).toBeVisible();
});

test('палец стоит на своей клавише у обеих рук', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [animation, midis] of [['finger-keys', [60, 62, 64]], ['finger-keys-left', [48, 50, 52, 54]], ['finger-keys-black', [60, 63, 66, 67]], ['finger-keys-down', [60, 59, 57, 55]]] as const) {
    await open(page, animation);
    for (const midi of midis) {
      await page.getByRole('button', { name: 'Следующий шаг' }).click();
      const key = (await page.locator(`[data-midi="${midi}"]`).boundingBox())!;
      const finger = (await page.locator('.finger-number.active circle').boundingBox())!;
      const middle = finger.x + finger.width / 2;
      expect(Math.abs(middle - (key.x + key.width / 2))).toBeLessThan(2);
      expect(finger.y + finger.height / 2).toBeLessThan(key.y + key.height);
    }
  }
});

test('на чёрные клавиши палец тянется, а рука стоит на месте', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'finger-keys-black');
  const places = new Set<number>();
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'Следующий шаг' }).click();
    places.add(Math.round((await page.locator('.top-hand .palm').first().boundingBox())!.x));
  }
  expect(places.size).toBe(1);
  await page.getByRole('button', { name: 'Следующий шаг' }).click();
  await expect(page.getByText('Рука остаётся на месте')).toBeVisible();
});

test('ритм: нота светится столько счётов, сколько длится', async ({ page }) => {
  await page.clock.install();
  await open(page, 'rhythm-long');
  await page.getByRole('button', { name: 'Следующий шаг' }).click();
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await expect(page.getByText('3 из 3')).toBeHidden();
  const lit: string[] = [];
  for (let i = 0; i < 100 && lit.length < 4; i++) {
    await page.clock.runFor(100);
    if (!(await page.getByText('3 из 3').isVisible())) continue;
    const word = await page.locator('.count-word.now').textContent();
    const beats = await page.locator('.beat-note.active').getAttribute('data-beats');
    const now = `${word} ${beats}`;
    if (lit.at(-1) !== now) lit.push(now);
  }
  expect(lit).toEqual(['раз 1', 'два 1', 'три 2', 'четыре 2']);
});

test('при уменьшенном движении сама не запускается', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await open(page, 'posture');
  await page.clock.runFor(20_000);
  await expect(page.getByText('1 из 7')).toBeVisible();
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await page.clock.runFor(8000);
  await expect(page.getByText('1 из 7')).toBeHidden();
});

test('на телефоне 340 px помещается, подпись не двигает кнопки', async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const animation of ALL) {
    await open(page, animation);
    const next = page.getByRole('button', { name: 'Следующий шаг' });
    const top = (await next.boundingBox())!.y;
    while (await next.isEnabled()) {
      await next.click();
      expect((await next.boundingBox())!.y).toBe(top);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(340);
  }
});
