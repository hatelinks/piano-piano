import { parseStored, type StoredSettings } from '../settings';
import { hasProgress, parseProgress } from './progress';
import type { Progress } from './types';

const APP = 'piano-piano';
const VERSION = 1;
const DAY = 24 * 60 * 60 * 1000;
/** Без сохранения в файл напоминаем через неделю, «Позже» откладывает на три дня. */
export const REMIND_AFTER = 7 * DAY;
export const SNOOZE = 3 * DAY;

/** Файл экспорта: прогресс и настройки. */
export interface Backup {
  app: typeof APP;
  version: number;
  /** Когда сохранён файл, мс с 1970 года. */
  savedAt: number;
  progress: Progress;
  /** null: в файле настроек нет, свои остаются как были. */
  settings: StoredSettings | null;
}

export const makeBackup = (progress: Progress, settings: StoredSettings | null, at: number): Backup => ({ app: APP, version: VERSION, savedAt: at, progress, settings });

export type BackupProblem = 'notJson' | 'notOurs' | 'newer';

export const PROBLEM_TEXT: Record<BackupProblem, string> = {
  notJson: 'Этот файл не читается. Выбери файл, который сохранило Piano Piano: его имя начинается с piano-piano.',
  notOurs: 'Это файл не из Piano Piano. Выбери файл, имя которого начинается с piano-piano.',
  newer: 'Файл сохранён более новой версией Piano Piano. Обнови страницу и попробуй ещё раз.',
};

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function parseBackup(text: string): { backup: Backup } | { problem: BackupProblem } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { problem: 'notJson' };
  }
  if (!isObject(raw) || raw.app !== APP || typeof raw.version !== 'number') return { problem: 'notOurs' };
  if (raw.version > VERSION) return { problem: 'newer' };
  const savedAt = typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) ? raw.savedAt : 0;
  return { backup: makeBackup(parseProgress(raw.progress), isObject(raw.settings) ? parseStored(JSON.stringify(raw.settings)) : null, savedAt) };
}

const two = (n: number): string => String(n).padStart(2, '0');
/** piano-piano-2026-12-23.json, дата по часам устройства. */
export const backupName = (at: Date): string => `${APP}-${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}.json`;

/** Что приложение помнит об экспорте. */
export interface BackupState {
  /** Когда прогресс последний раз сохранён в файл или загружен из файла. */
  exportedAt: number | null;
  /** До этого времени не напоминать. */
  snoozedUntil: number | null;
}
export const NO_BACKUP: Readonly<BackupState> = { exportedAt: null, snoozedUntil: null };

export function parseBackupState(raw: unknown): BackupState {
  const x = isObject(raw) ? raw : {};
  const time = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return { exportedAt: time(x.exportedAt), snoozedUntil: time(x.snoozedUntil) };
}

/** Самая ранняя запись прогресса. null: прогресса нет. */
function startedAt(p: Progress): number | null {
  const times = [...Object.values(p.lessons).map((l) => l.at), ...Object.values(p.songs).map((s) => s.best.at)];
  return times.length ? Math.min(...times) : null;
}

/** Есть прогресс, которого нет в файле. */
export const hasUnsaved = (p: Progress, state: BackupState): boolean =>
  hasProgress(p) && (state.exportedAt === null || (p.changedAt ?? 0) > state.exportedAt);

/** Пора напомнить: несохранённому прогрессу больше недели. */
export function shouldRemind(p: Progress, state: BackupState, now: number): boolean {
  if (!hasUnsaved(p, state)) return false;
  if (state.snoozedUntil !== null && now < state.snoozedUntil) return false;
  const since = state.exportedAt ?? startedAt(p) ?? now;
  return now - since >= REMIND_AFTER;
}
