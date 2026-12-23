// Работа без интернета. Список файлов подставляет сборка (vite.config.ts): всё, что попало в dist.
// Новые уроки, анимации и звуки попадают сюда сами.
//
// Правила:
// - страница (index.html): сначала сеть, чтобы после публикации сразу открылась новая версия; без сети из кэша;
// - остальные файлы: из кэша, по имени и отпечатку содержимого; чего в кэше нет, берём из сети;
// - новая версия скачивается целиком в фоне и включается при следующем запуске приложения.
const FILES = __FILES__;
const CACHE = 'piano-piano-files';
/** Сколько ждать страницу из сети, прежде чем открыть сохранённую. */
const PAGE_TIMEOUT_MS = 3000;

const scope = self.registration.scope;
const keyOf = (path) => `${scope}${path}?v=${FILES[path]}`;
/** Путь файла внутри приложения или null, если адрес чужой. Сам адрес приложения это index.html. */
function pathOf(url) {
  const { origin, pathname } = new URL(url);
  const full = origin + pathname;
  if (!full.startsWith(scope)) return null;
  const path = decodeURIComponent(full.slice(scope.length)) || 'index.html';
  return path in FILES ? path : null;
}

async function download() {
  const cache = await caches.open(CACHE);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const missing = Object.keys(FILES).filter((path) => !have.has(new URL(keyOf(path)).href));
  // Не всё сразу: у медленной сети и у GitHub Pages есть предел.
  let next = 0;
  const worker = async () => {
    while (next < missing.length) {
      const path = missing[next++];
      const response = await fetch(scope + path, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      await cache.put(keyOf(path), response);
    }
  };
  // Не скачался хоть один файл: версия не включается, браузер попробует ещё раз при следующем запуске.
  await Promise.all(Array.from({ length: 6 }, worker));
}

async function cleanUp() {
  const cache = await caches.open(CACHE);
  const keep = new Set(Object.keys(FILES).map((path) => new URL(keyOf(path)).href));
  await Promise.all((await cache.keys()).filter((r) => !keep.has(r.url)).map((r) => cache.delete(r)));
}

self.addEventListener('install', (event) => event.waitUntil(download()));
self.addEventListener('activate', (event) => event.waitUntil(cleanUp().then(() => self.clients.claim())));
// Страница при запуске просит включить скачанную версию.
self.addEventListener('message', (event) => {
  if (event.data === 'activate') void self.skipWaiting();
});

async function fromCache(path) {
  return (await caches.open(CACHE)).match(keyOf(path));
}

async function page(request) {
  const saved = fromCache('index.html');
  // no-cache: спросить у сервера, не изменилась ли страница, а не брать копию браузера.
  const fresh = fetch(request.url, { cache: 'no-cache' });
  // Если сеть ответит позже, чем кончится ожидание, ошибка никому не нужна.
  fresh.catch(() => undefined);
  const timeout = new Promise((done) => setTimeout(done, PAGE_TIMEOUT_MS, null));
  try {
    const response = await Promise.race([fresh, timeout]);
    if (response && response.ok) return response;
  } catch {
    // Сети нет.
  }
  return (await saved) ?? fresh;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const path = pathOf(request.url);
  if (path === null) return;
  if (request.mode === 'navigate') return event.respondWith(page(request));
  event.respondWith(fromCache(path).then((saved) => saved ?? fetch(request)));
});
