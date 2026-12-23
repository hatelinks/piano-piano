import { expect, test, type Page } from '@playwright/test';

/** Подставная MIDI-клавиатура: тот же интерфейс, что у браузера. */
async function fakeMidi(page: Page, clock: 'usb' | 'bluetooth' = 'usb'): Promise<void> {
  await page.addInitScript((kind) => {
    let sent = 0;
    const input: Record<string, unknown> = { id: 'usb', name: 'SMK-37 Pro', state: 'connected', onmidimessage: null };
    const inputs = new Map([['usb', input]]);
    const access = { inputs, outputs: new Map(), onstatechange: null as null | (() => void) };
    Object.assign(navigator, { requestMIDIAccess: async () => access });
    Object.assign(window, {
      send: (...data: number[]) => (input.onmidimessage as (e: unknown) => void)?.({ data: Uint8Array.from(data), timeStamp: performance.now() - (kind === 'bluetooth' ? 15000 + (sent++ % 5) * 4000 : 0) }),
      plug: (on: boolean) => {
        input.state = on ? 'connected' : 'disconnected';
        access.onstatechange?.();
      },
    });
  }, clock);
}
const send = (page: Page, ...data: number[]) => page.evaluate((d) => (window as unknown as { send(...x: number[]): void }).send(...d), data);
const plug = (page: Page, on: boolean) => page.evaluate((x) => (window as unknown as { plug(x: boolean): void }).plug(x), on);
const tap = async (page: Page, midi: number) => {
  await send(page, 0x90, midi, 90);
  await send(page, 0x80, midi, 0);
};
const lit = (page: Page) => page.locator('.key.now').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-midi'))));

async function connect(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Подключить' }).click();
  await expect(page.getByText('Нажми самую левую')).toBeVisible();
  await tap(page, 48);
  await expect(page.getByText('Теперь самую правую')).toBeVisible();
  await tap(page, 84);
  await expect(page.getByText('Играет: SMK-37 Pro')).toBeVisible();
}

test('весь путь: подключение, задания, отчёт без ложных ошибок', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fakeMidi(page);
  await connect(page);
  await page.screenshot({ path: 'test-results/home.png' });
  await page.getByRole('button', { name: 'Начать задания' }).click();
  for (let i = 0; i < 90 && !(await page.getByRole('heading', { name: 'Отчёт' }).isVisible()); i++) {
    const keys = await lit(page);
    if (i === 60) await page.screenshot({ path: 'test-results/task.png' });
    for (const k of keys) await send(page, 0x90, k, 80);
    for (const k of keys) await send(page, 0x80, k, 0);
    await page.waitForTimeout(40); // человек не повторит ноту быстрее, чем за 25 мс
  }
  const report = await page.locator('.report').innerText();
  expect(report).toContain('Все клавиши подряд: 37 из 37');
  expect(report).toContain('Аккорды: 10 из 10');
  expect(report).toContain('Две руки: 6 из 6');
  expect(report).toContain('Ошибки нарочно: 8 из 8');
  expect(report).toContain('Двойных срабатываний: 0');
  expect(report).not.toContain('просили');
  expect(errors).toEqual([]);
  await page.screenshot({ path: 'test-results/report.png' });
});

test('ошибка объясняется словами, верная нота после неё идёт дальше', async ({ page }) => {
  await fakeMidi(page);
  await connect(page);
  await page.getByRole('button', { name: 'Все клавиши подряд' }).click();
  await tap(page, 50);
  await expect(page.getByRole('status')).toContainText('Нужна До, ты нажал Ре');
  await page.screenshot({ path: 'test-results/wrong.png' });
  await tap(page, 48);
  await expect(page.getByText('2 из 37')).toBeVisible();
});

test('отключение клавиатуры видно, после возвращения игра продолжается', async ({ page }) => {
  await fakeMidi(page);
  await connect(page);
  await send(page, 0x90, 60, 80);
  expect(await lit(page)).toEqual([60]);
  await plug(page, false);
  await expect(page.getByRole('alert')).toContainText('Клавиатура отключилась');
  expect(await lit(page)).toEqual([]);
  await plug(page, true);
  await tap(page, 62);
  await expect(page.getByRole('alert')).toBeHidden();
});

test('браузер без MIDI получает понятный совет', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'requestMIDIAccess', { value: undefined }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Подключить' }).click();
  await expect(page.getByRole('alert')).toContainText('Открой страницу в Chrome');
});

test('экранная клавиатура: два касания сразу дают аккорд', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Попробовать без клавиатуры' }).click();
  await page.getByRole('button', { name: 'Аккорды' }).click();
  const [a, b] = await lit(page);
  const at = async (m: number) => {
    const box = (await page.locator(`[data-midi="${m}"]`).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height - 12 };
  };
  const client = await page.context().newCDPSession(page);
  const points = [await at(a!), await at(b!)];
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points.map((p, id) => ({ ...p, id })) });
  await expect(page.getByText('2 из 10')).toBeVisible();
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});

test('Bluetooth с неверными метками времени: задержка правдоподобна, ложных двойных нет', async ({ page }) => {
  await fakeMidi(page, 'bluetooth');
  await connect(page);
  for (const m of [60, 60, 62, 60, 62, 60]) {
    await tap(page, m);
    await page.waitForTimeout(60);
  }
  await page.getByRole('button', { name: 'Педаль' }).click();
  await page.getByRole('button', { name: 'Пропустить' }).click();
  const report = await page.locator('.report').innerText();
  expect(report).toContain('Двойных срабатываний: 0');
  expect(report).toContain('метки клавиатуры неверны');
  expect(Number(/обычно (\d+) мс/.exec(report)![1])).toBeLessThan(100);
});

/** Слушает то, что страница отдаёт в колонки: window.peak() даёт громкость сейчас. */
async function hear(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode) {
      if (to instanceof AudioDestinationNode) {
        const probe = this.context.createAnalyser();
        connect.call(this, probe);
        Object.assign(window, { peak: () => {
          const b = new Float32Array(probe.fftSize);
          probe.getFloatTimeDomainData(b);
          return Math.max(...b);
        } });
      }
      return connect.call(this, to);
    } as typeof AudioNode.prototype.connect;
  });
  return () => page.evaluate(() => (window as unknown as { peak(): number }).peak());
}

test('нажатая клавиша звучит роялем и замолкает, когда её отпустили', async ({ page }) => {
  const peak = await hear(page);
  const samples: string[] = [];
  page.on('requestfinished', (r) => { if (r.url().includes('/piano/')) samples.push(r.url()); });
  await fakeMidi(page);
  await connect(page);
  await expect.poll(() => samples.length).toBe(66);
  expect(samples.every((url) => url.startsWith('http://localhost:4173/'))).toBe(true);
  await send(page, 0x90, 60, 55);
  await expect.poll(peak).toBeGreaterThan(0.03);
  await send(page, 0x80, 60, 0);
  await expect.poll(peak).toBeLessThan(0.001);
});

test('записи рояля не загрузились: клавиша всё равно звучит', async ({ page }) => {
  const peak = await hear(page);
  await page.route('**/piano/**', (route) => route.abort());
  await fakeMidi(page);
  await connect(page);
  await send(page, 0x90, 60, 55);
  await expect.poll(peak).toBeGreaterThan(0.03);
});
