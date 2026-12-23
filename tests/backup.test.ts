import { describe, expect, it } from 'vitest';
import { backupName, hasUnsaved, makeBackup, NO_BACKUP, parseBackup, REMIND_AFTER, shouldRemind, SNOOZE } from '../src/core/progress/backup';
import { passLesson, recordSong, sameProgress, skipLesson } from '../src/core/progress/progress';
import { EMPTY_PROGRESS } from '../src/core/progress/types';
import { changeSong, EMPTY } from '../src/core/settings';

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 1);
const some = recordSong(skipLesson(passLesson(EMPTY_PROGRESS, 'a', T0), 'b', T0 + 1), 'ode', { percent: 84, stars: 2, mode: 'wait' }, { hands: 'right', speed: 80 }, T0 + 2);

describe('файл экспорта', () => {
  it('прогресс и настройки возвращаются из файла без изменений', () => {
    const settings = changeSong(EMPTY, 'ode', { hands: 'both', speed: 60 });
    const parsed = parseBackup(JSON.stringify(makeBackup(some, settings, T0 + 5)));
    expect(parsed).toEqual({ backup: { app: 'piano-piano', version: 1, savedAt: T0 + 5, progress: some, settings } });
  });

  it('файл без настроек свои настройки не трогает', () => {
    const parsed = parseBackup(JSON.stringify({ app: 'piano-piano', version: 1, progress: some }));
    expect('backup' in parsed && parsed.backup.settings).toBeNull();
  });

  it('чужой, испорченный и слишком новый файл названы по-разному', () => {
    expect(parseBackup('не json')).toEqual({ problem: 'notJson' });
    expect(parseBackup('{"hello":1}')).toEqual({ problem: 'notOurs' });
    expect(parseBackup('[]')).toEqual({ problem: 'notOurs' });
    expect(parseBackup(JSON.stringify({ app: 'piano-piano', version: 2, progress: some }))).toEqual({ problem: 'newer' });
  });

  it('имя файла с датой', () => {
    expect(backupName(new Date(2026, 0, 5))).toBe('piano-piano-2026-01-05.json');
  });

  it('sameProgress не зависит от порядка записей', () => {
    const other = passLesson(skipLesson(recordSong(EMPTY_PROGRESS, 'ode', { percent: 84, stars: 2, mode: 'wait' }, { hands: 'right', speed: 80 }, T0 + 2), 'b', T0 + 1), 'a', T0);
    expect(sameProgress(some, other)).toBe(true);
    expect(sameProgress(some, passLesson(some, 'b', T0 + 9))).toBe(false);
  });
});

describe('напоминание об экспорте', () => {
  it('без прогресса не напоминаем', () => {
    expect(shouldRemind(EMPTY_PROGRESS, NO_BACKUP, T0 + 365 * DAY)).toBe(false);
  });

  it('ни разу не сохраняли: через неделю после первой записи', () => {
    expect(hasUnsaved(some, NO_BACKUP)).toBe(true);
    expect(shouldRemind(some, NO_BACKUP, T0 + REMIND_AFTER - 1)).toBe(false);
    expect(shouldRemind(some, NO_BACKUP, T0 + REMIND_AFTER)).toBe(true);
  });

  it('после экспорта молчим, пока нет нового', () => {
    const saved = { exportedAt: T0 + DAY, snoozedUntil: null };
    expect(hasUnsaved(some, saved)).toBe(false);
    expect(shouldRemind(some, saved, T0 + 365 * DAY)).toBe(false);
  });

  it('новое после экспорта: через неделю после экспорта', () => {
    const saved = { exportedAt: T0 + DAY, snoozedUntil: null };
    const more = passLesson(some, 'c', T0 + 2 * DAY);
    expect(shouldRemind(more, saved, T0 + 7 * DAY)).toBe(false);
    expect(shouldRemind(more, saved, T0 + 8 * DAY)).toBe(true);
  });

  it('«Позже» откладывает на три дня', () => {
    const now = T0 + 10 * DAY;
    const snoozed = { exportedAt: null, snoozedUntil: now + SNOOZE };
    expect(shouldRemind(some, snoozed, now + SNOOZE - 1)).toBe(false);
    expect(shouldRemind(some, snoozed, now + SNOOZE)).toBe(true);
  });
});
