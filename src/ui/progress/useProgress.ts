import { useSyncExternalStore } from 'react';
import type { GameResult, PlaySettings } from '../../core/game/types';
import { backupName, makeBackup, NO_BACKUP, parseBackup, SNOOZE, type BackupProblem, type BackupState } from '../../core/progress/backup';
import * as edit from '../../core/progress/progress';
import { EMPTY_PROGRESS, type Progress } from '../../core/progress/types';
import { downloadText } from '../../platform/files';
import { announceChange, loadBackupState, loadProgress, onOtherTabChange, updateBackupState, updateProgress } from '../../platform/progressStore';
import { loadSettings, saveSettings } from '../../platform/settingsStore';
import { askPersistent } from '../../platform/storage';

interface State {
  progress: Progress;
  backup: BackupState;
  /** false: прогресс ещё читается из хранилища, показывать его рано. */
  ready: boolean;
}

// Одно состояние на всё приложение: меню, песня и настройки видят один и тот же прогресс.
let state: State = { progress: EMPTY_PROGRESS, backup: NO_BACKUP, ready: false };
const listeners = new Set<() => void>();
let started = false;

function set(next: Partial<State>): void {
  state = { ...state, ...next, ready: true };
  listeners.forEach((l) => l());
}

async function reload(): Promise<void> {
  const [progress, backup] = await Promise.all([loadProgress(), loadBackupState()]);
  set({ progress, backup });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!started) {
    started = true;
    void reload();
    onOtherTabChange(() => void reload());
  }
  return () => listeners.delete(listener);
}

async function change(fn: (p: Progress, now: number) => Progress): Promise<void> {
  set({ progress: await updateProgress((p) => fn(p, Date.now())) });
  announceChange();
  // Появилось что хранить: просим браузер не удалять данные.
  void askPersistent();
}

async function changeBackup(fn: (s: BackupState) => BackupState): Promise<void> {
  set({ backup: await updateBackupState(fn) });
  announceChange();
}

/** Урок пройден. */
export const passLesson = (lesson: string): Promise<void> => change((p, now) => edit.passLesson(p, lesson, now));
/** Урок пропущен. Пройденный урок остаётся пройденным. */
export const skipLesson = (lesson: string): Promise<void> => change((p, now) => edit.skipLesson(p, lesson, now));
/** Снять отметку с урока. */
export const resetLesson = (lesson: string): Promise<void> => change((p, now) => edit.resetLesson(p, lesson, now));
/** Песня сыграна целиком. Повтор отдельных тактов не записывать. */
export const recordSong = (song: string, result: Pick<GameResult, 'percent' | 'stars' | 'mode'>, settings: Pick<PlaySettings, 'hands' | 'speed'>): Promise<void> =>
  change((p, now) => edit.recordSong(p, song, result, settings, now));

/** Сохраняет прогресс и настройки файлом в «Загрузки». */
export async function exportToFile(): Promise<void> {
  const now = Date.now();
  downloadText(backupName(new Date(now)), JSON.stringify(makeBackup(await loadProgress(), loadSettings(), now), null, 2));
  await changeBackup(() => ({ exportedAt: now, snoozedUntil: null }));
}

export type ImportResult = { ok: true; lessons: number; songs: number; settings: boolean } | { ok: false; problem: BackupProblem };

/** Добавляет прогресс из файла к текущему: ничего не стирает, из двух результатов остаётся лучший. Настройки берутся из файла. */
export async function importFromText(text: string): Promise<ImportResult> {
  const parsed = parseBackup(text);
  if ('problem' in parsed) return { ok: false, problem: parsed.problem };
  const { progress: file, settings } = parsed.backup;
  let merged = file;
  await change((p) => (merged = edit.mergeProgress(p, file)));
  if (settings) saveSettings(settings);
  // Весь прогресс теперь есть в выбранном файле: напоминать о сохранении незачем.
  if (edit.sameProgress(merged, file)) await changeBackup(() => ({ exportedAt: Date.now(), snoozedUntil: null }));
  return { ok: true, lessons: Object.keys(file.lessons).length, songs: Object.keys(file.songs).length, settings: settings !== null };
}

/** «Позже»: не напоминать об экспорте три дня. */
export const snoozeReminder = (): Promise<void> => changeBackup((s) => ({ ...s, snoozedUntil: Date.now() + SNOOZE }));

const snapshot = (): State => state;

/**
 * Прогресс уроков и песен. Провайдер не нужен. Читать через функции из `core/progress/progress`:
 * `lessonMark(progress, id)`, `countLessons(progress, ids)`, `songProgress(progress, id)`.
 */
export function useProgress() {
  const { progress, backup, ready } = useSyncExternalStore(subscribe, snapshot);
  return { progress, backup, ready, passLesson, skipLesson, resetLesson, recordSong };
}
