import type { GameResult, PlaySettings } from '../game/types';
import type { LessonMark, LessonProgress, Progress, SongBest, SongProgress } from './types';

// Чтение

/** null: урок не пройден и не пропущен. */
export const lessonMark = (p: Progress, lesson: string): LessonMark | null => p.lessons[lesson]?.mark ?? null;

export interface LessonCount { passed: number; skipped: number; total: number }

/** Прогресс раздела или курса: сколько из его уроков пройдено и сколько пропущено. */
export function countLessons(p: Progress, lessons: readonly string[]): LessonCount {
  const count = (mark: LessonMark) => lessons.filter((id) => lessonMark(p, id) === mark).length;
  return { passed: count('passed'), skipped: count('skipped'), total: lessons.length };
}

/** Первый урок без отметки «пройден»: с него предложить продолжить. Пропущенные тоже ждут. null: всё пройдено. */
export const nextLesson = (p: Progress, lessons: readonly string[]): string | null =>
  lessons.find((id) => lessonMark(p, id) !== 'passed') ?? null;

/** null: песню ещё не играли целиком. */
export const songProgress = (p: Progress, song: string): SongProgress | null => p.songs[song] ?? null;

export const hasProgress = (p: Progress): boolean => Object.keys(p.lessons).length + Object.keys(p.songs).length > 0;

// Изменение

function setLesson(p: Progress, lesson: string, mark: LessonMark, at: number): Progress {
  return { ...p, lessons: { ...p.lessons, [lesson]: { mark, at } }, changedAt: at };
}

export const passLesson = (p: Progress, lesson: string, at: number): Progress => setLesson(p, lesson, 'passed', at);

/** Пройденный урок пропуском не испортить: он остаётся пройденным. */
export const skipLesson = (p: Progress, lesson: string, at: number): Progress =>
  lessonMark(p, lesson) === 'passed' ? p : setLesson(p, lesson, 'skipped', at);

/** Снимает отметку: урок снова как новый. */
export function resetLesson(p: Progress, lesson: string, at: number): Progress {
  if (!(lesson in p.lessons)) return p;
  return { ...p, lessons: Object.fromEntries(Object.entries(p.lessons).filter(([id]) => id !== lesson)), changedAt: at };
}

/** Выше процент, при равном выше скорость, при равной раньше сыграно. */
const better = (a: SongBest, b: SongBest): SongBest =>
  b.percent > a.percent || (b.percent === a.percent && (b.speed > a.speed || (b.speed === a.speed && b.at < a.at))) ? b : a;

/** Записывает проход песни целиком. Повтор отдельных тактов сюда не передавать. */
export function recordSong(p: Progress, song: string, result: Pick<GameResult, 'percent' | 'stars' | 'mode'>, settings: Pick<PlaySettings, 'hands' | 'speed'>, at: number): Progress {
  const now: SongBest = { percent: result.percent, stars: result.stars, mode: result.mode, hands: settings.hands, speed: settings.speed, at };
  const before = p.songs[song];
  const next: SongProgress = { plays: (before?.plays ?? 0) + 1, lastAt: at, best: before ? better(before.best, now) : now };
  return { ...p, songs: { ...p.songs, [song]: next }, changedAt: at };
}

// Слияние и разбор

const later = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.max(a, b));

function mergeLesson(a: LessonProgress | undefined, b: LessonProgress): LessonProgress {
  if (!a) return b;
  if (a.mark !== b.mark) return a.mark === 'passed' ? a : b;
  // Одинаковые отметки: пройден тогда, когда пройден впервые.
  return a.at <= b.at ? a : b;
}

function mergeSong(a: SongProgress | undefined, b: SongProgress): SongProgress {
  if (!a) return b;
  // Число проходов не складываем: один и тот же файл можно загрузить дважды.
  return { plays: Math.max(a.plays, b.plays), lastAt: Math.max(a.lastAt, b.lastAt), best: better(a.best, b.best) };
}

/** Объединяет прогресс без потерь: «пройден» сильнее «пропущен», у песни остаётся лучший проход. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const lessons = { ...a.lessons };
  for (const [id, l] of Object.entries(b.lessons)) lessons[id] = mergeLesson(a.lessons[id], l);
  const songs = { ...a.songs };
  for (const [id, s] of Object.entries(b.songs)) songs[id] = mergeSong(a.songs[id], s);
  return { lessons, songs, changedAt: later(a.changedAt, b.changedAt) };
}

const sorted = <T>(record: Record<string, T>): [string, T][] => Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
/** Те же отметки и те же результаты. */
export const sameProgress = (a: Progress, b: Progress): boolean =>
  JSON.stringify([sorted(a.lessons), sorted(a.songs)]) === JSON.stringify([sorted(b.lessons), sorted(b.songs)]);

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const time = (x: unknown): number | undefined => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : undefined);
const whole = (x: unknown, min: number, max: number): number | undefined =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max ? x : undefined;
const oneOf = <T>(x: unknown, ...allowed: T[]): T | undefined => allowed.find((a) => a === x);

function parseLesson(x: unknown): LessonProgress | undefined {
  if (!isObject(x)) return undefined;
  const mark = oneOf<LessonMark>(x.mark, 'passed', 'skipped');
  const at = time(x.at);
  return mark && at !== undefined ? { mark, at } : undefined;
}

function parseBest(x: unknown): SongBest | undefined {
  if (!isObject(x)) return undefined;
  const best = {
    percent: whole(x.percent, 0, 100),
    stars: oneOf<SongBest['stars']>(x.stars, 1, 2, 3),
    mode: oneOf<SongBest['mode']>(x.mode, 'wait', 'tempo'),
    hands: oneOf<SongBest['hands']>(x.hands, 'right', 'left', 'both'),
    speed: whole(x.speed, 1, 100),
    at: time(x.at),
  };
  return Object.values(best).every((v) => v !== undefined) ? (best as SongBest) : undefined;
}

function parseSong(x: unknown): SongProgress | undefined {
  if (!isObject(x)) return undefined;
  const best = parseBest(x.best);
  if (!best) return undefined;
  return { plays: whole(x.plays, 1, Number.MAX_SAFE_INTEGER) ?? 1, lastAt: time(x.lastAt) ?? best.at, best };
}

function parseRecord<T>(x: unknown, parse: (x: unknown) => T | undefined): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObject(x)) return out;
  for (const [id, value] of Object.entries(x)) {
    const parsed = parse(value);
    if (parsed) out[id] = parsed;
  }
  return out;
}

/** Из хранилища или файла: оставляет только понятные записи. Испорченное не мешает заниматься. */
export function parseProgress(raw: unknown): Progress {
  const x = isObject(raw) ? raw : {};
  const p: Progress = { lessons: parseRecord(x.lessons, parseLesson), songs: parseRecord(x.songs, parseSong), changedAt: time(x.changedAt) ?? null };
  if (p.changedAt === null && hasProgress(p)) {
    p.changedAt = Math.max(...Object.values(p.lessons).map((l) => l.at), ...Object.values(p.songs).map((s) => s.lastAt));
  }
  return p;
}
