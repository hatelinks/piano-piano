/** Разделы меню: всегда открыты, замков нет. */
export const TABS = ['courses', 'trainings', 'songs', 'settings'] as const;
export type Tab = (typeof TABS)[number];

export type Route = { at: Tab } | { at: 'song'; id: string } | { at: 'check' };

/** С чего начинается приложение. Пока уроков нет, это песни. */
export const START: Route = { at: 'songs' };

/** Адрес после #. По нему работают «Назад» браузера и перезагрузка. */
export function routeHash(r: Route): string {
  return r.at === 'song' ? `#/songs/${encodeURIComponent(r.id)}` : `#/${r.at}`;
}

/** Незнакомый адрес ведёт в начало. */
export function parseRoute(hash: string): Route {
  const [at = '', id, ...rest] = hash.replace(/^#?\/?/, '').split('/');
  if (rest.length) return START;
  if (at === 'songs' && id) {
    try {
      return { at: 'song', id: decodeURIComponent(id) };
    } catch {
      return START;
    }
  }
  if (id) return START;
  if (at === 'check') return { at };
  const tab = TABS.find((t) => t === at);
  return tab ? { at: tab } : START;
}

/** Что подсветить в меню. */
export const tabOf = (r: Route): Tab => (r.at === 'song' ? 'songs' : r.at === 'check' ? 'settings' : r.at);
