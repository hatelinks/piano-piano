import { expect, test } from '@playwright/test';
import { awake, countStarts, fakeMidi, hear, midiAllowed, send, tap } from './midi';

test('доступ уже разрешён: клавиши звучат в меню без единого нажатия на экран', async ({ page }) => {
  const peak = await hear(page);
  await fakeMidi(page);
  await midiAllowed(page);
  await page.goto('/');
  await expect(page.getByText('SMK-37 Pro')).toBeVisible();
  await send(page, 0x90, 60, 90);
  await expect.poll(peak).toBeGreaterThan(0.03);
  await send(page, 0x80, 60, 0);
  await expect.poll(peak).toBeLessThan(0.001);
});

test('первый раз: клавиатуру подключает кнопка в меню', async ({ page }) => {
  const peak = await hear(page);
  await fakeMidi(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Подключить клавиатуру' }).click();
  await expect(page.getByText('SMK-37 Pro')).toBeVisible();
  await send(page, 0x90, 60, 90);
  await expect.poll(peak).toBeGreaterThan(0.03);
});

test('одно нажатие звучит один раз: в каждом разделе меню, в проверке, в песне и на паузе', async ({ page }) => {
  const starts = await countStarts(page);
  await fakeMidi(page);
  await midiAllowed(page);
  await page.goto('/');
  await expect(page.getByText('SMK-37 Pro')).toBeVisible();
  const once = async (midi: number): Promise<void> => {
    const before = await starts();
    await tap(page, midi);
    await page.waitForTimeout(100);
    expect(await starts()).toBe(before + 1);
  };
  for (const tab of ['Курсы', 'Тренировки', 'Песни', 'Настройки']) {
    await page.getByRole('navigation').getByRole('link', { name: tab }).click();
    await expect(page.getByRole('heading', { level: 1, name: tab })).toBeVisible();
    await awake(page);
    await once(60);
  }
  await page.getByRole('button', { name: 'Проверить клавиатуру' }).click();
  await once(62);
  await page.getByRole('button', { name: 'В меню' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Песни' }).click();
  await page.getByRole('button', { name: 'Играть: Ода к радости' }).click();
  await expect(page.getByText('Сыграй Ми (E)')).toBeVisible();
  await once(67); // мимо ноты: сопровождение стоит, слышна только своя клавиша
  await page.getByRole('button', { name: 'Пауза' }).click();
  await once(65);
});

test('звук, выключенный на странице проверки, снова включается в меню', async ({ page }) => {
  const starts = await countStarts(page);
  await fakeMidi(page);
  await midiAllowed(page);
  await page.goto('/#/settings');
  await expect(page.getByText('SMK-37 Pro')).toBeVisible();
  await page.getByRole('button', { name: 'Проверить клавиатуру' }).click();
  await page.getByRole('button', { name: 'Попробовать без клавиатуры' }).click();
  await page.getByLabel('Звук со страницы').uncheck();
  await tap(page, 60);
  expect(await starts()).toBe(0);
  await page.getByRole('button', { name: 'В меню' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Настройки' })).toBeVisible(); // адрес меняется не мгновенно
  await tap(page, 60);
  await expect.poll(starts).toBe(1);
});

test('громкость своих клавиш из настроек действует и в меню', async ({ page }) => {
  const peak = await hear(page);
  await page.addInitScript(() => localStorage.setItem('piano-piano/settings', JSON.stringify({ volumes: { keys: 0 } })));
  const starts = await countStarts(page);
  await fakeMidi(page);
  await midiAllowed(page);
  await page.goto('/');
  await expect(page.getByText('SMK-37 Pro')).toBeVisible();
  await page.waitForTimeout(200);
  await send(page, 0x90, 60, 120);
  await expect.poll(starts).toBe(1);
  await page.waitForTimeout(150);
  expect(await peak()).toBeLessThan(0.001);
});

test('браузер держит звук выключенным: просим нажать, старые нажатия потом не звучат', async ({ page }) => {
  // Подмена: Playwright сам считается нажатием, настоящий запрет в нём не воспроизвести.
  await page.addInitScript(() => {
    let allowed = false;
    addEventListener('pointerdown', () => { allowed = true; }, true);
    const Real = AudioContext;
    window.AudioContext = class extends Real {
      constructor(o?: AudioContextOptions) {
        super(o);
        void super.suspend();
      }
      override resume(): Promise<void> {
        return allowed ? super.resume() : new Promise(() => undefined);
      }
    };
  });
  const starts = await countStarts(page);
  await fakeMidi(page);
  await midiAllowed(page);
  await page.goto('/');
  const hint = page.getByText('Нажми в любом месте страницы, чтобы включить звук');
  await expect(hint).toBeVisible();
  for (const m of [60, 62, 64]) await tap(page, m);
  await send(page, 0x90, 65, 90);
  await page.waitForTimeout(400);
  const top = (await page.getByRole('heading', { level: 1 }).boundingBox())!.y;
  await page.getByRole('heading', { level: 1 }).click();
  await expect(hint).toBeHidden();
  expect((await page.getByRole('heading', { level: 1 }).boundingBox())!.y).toBe(top); // кнопка под пальцем не уезжает
  expect(await starts()).toBe(0);
  await tap(page, 60);
  await expect.poll(starts).toBe(1);
});
