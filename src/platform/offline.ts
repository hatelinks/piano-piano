/** ready: приложение скачано и откроется без интернета. */
export type OfflineState = 'unsupported' | 'loading' | 'ready';

let state: OfflineState = typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? 'loading' : 'unsupported';
const listeners = new Set<() => void>();

export const offlineState = (): OfflineState => state;
export function onOfflineChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Включает работу без интернета. Вызывается один раз при запуске.
 * Новая версия скачивается в фоне и включается при следующем запуске: посреди занятия ничего не перезагружается.
 */
export function startOffline(): void {
  // При разработке кэш только мешает.
  if (state === 'unsupported' || !import.meta.env.PROD) return;
  const sw = navigator.serviceWorker;
  let asked = false;
  // Скачанная версия включилась по нашей просьбе: показываем её. Это первая секунда после запуска.
  sw.addEventListener('controllerchange', () => {
    if (asked) location.reload();
  });
  void (async () => {
    try {
      // updateViaCache: сам sw.js всегда спрашиваем у сервера, иначе обновление опоздает.
      const registration = await sw.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' });
      if (registration.waiting && sw.controller) {
        asked = true;
        registration.waiting.postMessage('activate');
      }
      // Приложение может быть открыто неделями: проверяем обновление, когда к нему возвращаются.
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) void registration.update().catch(() => undefined);
      });
      await sw.ready;
      state = 'ready';
      listeners.forEach((l) => l());
    } catch {
      // Без service worker приложение работает как раньше, только с сетью.
    }
  })();
}
