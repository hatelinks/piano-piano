import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

const DIST = join(import.meta.dirname, '..', 'dist');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

/** Свой сервер с собранным приложением: его можно выключить по-настоящему и «опубликовать» на нём новую версию. */
async function serve(): Promise<{ url: string; publish(): void; stop(): Promise<void>; server: Server }> {
  let version = 1;
  const server = createServer((request, response) => {
    void (async () => {
      const path = normalize(decodeURIComponent(new URL(request.url!, 'http://x').pathname)).replace(/^[/\\]+/, '') || 'index.html';
      try {
        let body: Buffer | string = await readFile(join(DIST, path));
        // Версия 2: другая страница и, как после настоящей сборки, другой отпечаток в sw.js.
        if (version === 2 && path === 'index.html') body = body.toString().replace('<title>Piano Piano</title>', '<title>Piano Piano 2</title>');
        if (version === 2 && path === 'sw.js') body = body.toString().replace(/("index\.html": ")[0-9a-f]+/, '$1second');
        response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
      } catch {
        response.writeHead(404).end();
      }
    })();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return {
    server,
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    publish: () => void (version = 2),
    stop: () => new Promise((done) => {
      server.closeAllConnections();
      server.close(() => done());
    }),
  };
}

/** Service worker скачал всё и управляет страницей. */
const ready = (page: Page) => page.evaluate(async () => {
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) await new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
});
const fileOk = (page: Page, path: string) => page.evaluate(async (p) => (await fetch(p)).ok, path);

test('без сети приложение открывается, сэмплы рояля и значки на месте', async ({ page }) => {
  const site = await serve();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(site.url);
  await ready(page);
  await page.goto(`${site.url}#/settings`);
  await expect(page.getByText('✓ Приложение скачано и работает без интернета.')).toBeVisible();

  await site.stop();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Настройки' })).toBeVisible();
  await expect(page.getByText('✓ Приложение скачано и работает без интернета.')).toBeVisible();
  // Шрифт и стили тоже из кэша: страница выглядит как обычно.
  expect(await page.evaluate(() => document.fonts.ready.then(() => getComputedStyle(document.body).fontFamily))).toContain('Nunito');
  for (const path of ['piano/4/33.mp3', 'piano/8/60.mp3', 'piano/12/96.mp3', 'icons/icon-192.png', 'manifest.webmanifest']) expect(await fileOk(page, path), path).toBe(true);
  // Все файлы сборки в кэше, ни одного лишнего.
  const cached = await page.evaluate(async () => (await (await caches.open('piano-piano-files')).keys()).length);
  const built = Object.keys(JSON.parse((await readFile(join(DIST, 'sw.js'), 'utf8')).match(/const FILES = (\{[^}]*\})/)![1])).length;
  expect(built).toBeGreaterThan(70);
  expect(cached).toBe(built);
  // Файла, которого нет в приложении, без сети нет: кэш не отвечает на всё подряд.
  expect(await page.evaluate(() => fetch('nope.mp3').then((r) => r.ok, () => false))).toBe(false);
  expect(errors).toEqual([]);
});

test('новая версия: с сетью видна сразу, без сети со следующего запуска', async ({ page }) => {
  const site = await serve();
  await page.goto(site.url);
  await ready(page);
  await expect(page).toHaveTitle('Piano Piano');

  site.publish();
  // Сеть есть: страница новая сразу, старый кэш её не держит.
  await page.reload();
  await expect(page).toHaveTitle('Piano Piano 2');
  // Новая версия скачивается в фоне и ждёт.
  await expect.poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting))).toBe(true);

  // Следующий запуск: версия включается.
  await page.goto(site.url);
  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const keys = await (await caches.open('piano-piano-files')).keys();
    return !registration?.waiting && keys.some((r) => r.url.endsWith('index.html?v=second'));
    // Приложение само перезагружается, когда версия включилась: вопрос, заданный в этот миг, повторяем.
  }).catch(() => false)).toBe(true);
  await expect(page).toHaveTitle('Piano Piano 2');

  await site.stop();
  await page.reload();
  await expect(page).toHaveTitle('Piano Piano 2');
  await page.goto(`${site.url}#/songs`);
  await expect(page.getByRole('button', { name: 'Играть' }).first()).toBeVisible();
  expect(await fileOk(page, 'piano/8/60.mp3')).toBe(true);
});
