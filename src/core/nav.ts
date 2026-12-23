/** Разделы меню: всегда открыты, замков нет. */
export const TABS = ['courses', 'trainings', 'songs', 'settings'] as const;
export type Tab = (typeof TABS)[number];

/** 'test': проверка по желанию вместо урока. */
export type LessonStep = number | 'test';

export type Route =
  | { at: Tab }
  /** Без step: начало урока. Шаги считаются с 1. */
  | { at: 'lesson'; id: string; step?: LessonStep }
  | { at: 'song'; id: string }
  /** Ноты песни без игры. */
  | { at: 'sheet'; id: string }
  | { at: 'check' };

/** С чего начинается приложение. Пока уроков нет, это песни. */
export const START: Route = { at: 'songs' };

/** Адрес после #. По нему работают «Назад» браузера и перезагрузка. */
export function routeHash(r: Route): string {
  switch (r.at) {
    case 'lesson': return `#/courses/${encodeURIComponent(r.id)}${r.step === undefined ? '' : `/${r.step}`}`;
    case 'song': return `#/songs/${encodeURIComponent(r.id)}`;
    case 'sheet': return `#/songs/${encodeURIComponent(r.id)}/notes`;
    default: return `#/${r.at}`;
  }
}

/** Незнакомый адрес ведёт в начало. */
export function parseRoute(hash: string): Route {
  let parts: string[];
  try {
    parts = hash.replace(/^#?\/?/, '').split('/').map(decodeURIComponent);
  } catch {
    return START;
  }
  const [at, id, view] = parts;
  if (id === undefined) {
    if (at === 'check') return { at };
    const tab = TABS.find((t) => t === at);
    return tab ? { at: tab } : START;
  }
  if (id && at === 'courses' && parts.length === 2) return { at: 'lesson', id };
  if (id && at === 'courses' && parts.length === 3) {
    if (view === 'test') return { at: 'lesson', id, step: view };
    if (/^[1-9]\d?$/.test(view!)) return { at: 'lesson', id, step: Number(view) };
  }
  if (id && at === 'songs' && parts.length === 2) return { at: 'song', id };
  if (id && at === 'songs' && view === 'notes' && parts.length === 3) return { at: 'sheet', id };
  return START;
}

/** Что подсветить в меню. */
export function tabOf(r: Route): Tab {
  switch (r.at) {
    case 'lesson': return 'courses';
    case 'song':
    case 'sheet': return 'songs';
    case 'check': return 'settings';
    default: return r.at;
  }
}
