import { describe, expect, it } from 'vitest';
import { countLessons, hasProgress, lessonMark, mergeProgress, nextLesson, parseProgress, passLesson, recordSong, resetLesson, skipLesson, songProgress } from '../src/core/progress/progress';
import { EMPTY_PROGRESS } from '../src/core/progress/types';

const right80 = { hands: 'right', speed: 80 } as const;
const result = (percent: number, stars: 1 | 2 | 3 = 3) => ({ percent, stars, mode: 'wait' } as const);

describe('уроки', () => {
  it('нового урока в прогрессе нет', () => {
    expect(lessonMark(EMPTY_PROGRESS, 'a')).toBeNull();
    expect(hasProgress(EMPTY_PROGRESS)).toBe(false);
    expect(EMPTY_PROGRESS.changedAt).toBeNull();
  });

  it('пропущенный отмечен отдельно от пройденного', () => {
    const p = skipLesson(passLesson(EMPTY_PROGRESS, 'a', 1), 'b', 2);
    expect(lessonMark(p, 'a')).toBe('passed');
    expect(lessonMark(p, 'b')).toBe('skipped');
    expect(countLessons(p, ['a', 'b', 'c'])).toEqual({ passed: 1, skipped: 1, total: 3 });
    expect(p.changedAt).toBe(2);
  });

  it('к пропущенному можно вернуться и пройти', () => {
    const p = passLesson(skipLesson(EMPTY_PROGRESS, 'a', 1), 'a', 5);
    expect(p.lessons.a).toEqual({ mark: 'passed', at: 5 });
  });

  it('пропуск не стирает пройденный урок', () => {
    const passed = passLesson(EMPTY_PROGRESS, 'a', 1);
    expect(skipLesson(passed, 'a', 9)).toBe(passed);
  });

  it('отметку можно снять', () => {
    const p = resetLesson(skipLesson(EMPTY_PROGRESS, 'a', 1), 'a', 2);
    expect(lessonMark(p, 'a')).toBeNull();
    expect(p.changedAt).toBe(2);
    expect(resetLesson(p, 'a', 3)).toBe(p);
  });

  it('продолжить с первого непройденного, пропущенный тоже ждёт', () => {
    const p = passLesson(skipLesson(passLesson(EMPTY_PROGRESS, 'a', 1), 'b', 2), 'c', 3);
    expect(nextLesson(p, ['a', 'b', 'c', 'd'])).toBe('b');
    expect(nextLesson(p, ['a', 'c'])).toBeNull();
  });

  it('старый прогресс не меняется', () => {
    passLesson(EMPTY_PROGRESS, 'a', 1);
    expect(EMPTY_PROGRESS.lessons).toEqual({});
  });
});

describe('песни', () => {
  it('первый проход становится лучшим', () => {
    const p = recordSong(EMPTY_PROGRESS, 'ode', result(84, 2), right80, 10);
    expect(songProgress(p, 'ode')).toEqual({ plays: 1, lastAt: 10, best: { percent: 84, stars: 2, mode: 'wait', hands: 'right', speed: 80, at: 10 } });
    expect(songProgress(p, 'other')).toBeNull();
  });

  it('слабый проход считается, но лучший не трогает', () => {
    let p = recordSong(EMPTY_PROGRESS, 'ode', result(96), right80, 10);
    p = recordSong(p, 'ode', result(70, 1), { hands: 'both', speed: 100 }, 20);
    expect(songProgress(p, 'ode')).toMatchObject({ plays: 2, lastAt: 20, best: { percent: 96, at: 10 } });
  });

  it('при равном проценте лучше тот, что быстрее', () => {
    let p = recordSong(EMPTY_PROGRESS, 'ode', result(100), { hands: 'right', speed: 60 }, 10);
    p = recordSong(p, 'ode', result(100), { hands: 'right', speed: 100 }, 20);
    p = recordSong(p, 'ode', result(100), { hands: 'right', speed: 80 }, 30);
    expect(songProgress(p, 'ode')?.best).toMatchObject({ speed: 100, at: 20 });
  });
});

describe('слияние', () => {
  it('«пройден» сильнее «пропущен» в любом порядке', () => {
    const a = passLesson(EMPTY_PROGRESS, 'x', 1);
    const b = skipLesson(skipLesson(EMPTY_PROGRESS, 'x', 7), 'y', 8);
    for (const m of [mergeProgress(a, b), mergeProgress(b, a)]) {
      expect(m.lessons).toEqual({ x: { mark: 'passed', at: 1 }, y: { mark: 'skipped', at: 8 } });
      expect(m.changedAt).toBe(8);
    }
  });

  it('у песни остаётся лучший проход, проходы не удваиваются', () => {
    const a = recordSong(recordSong(EMPTY_PROGRESS, 'ode', result(90, 2), right80, 1), 'ode', result(60, 1), right80, 2);
    const b = recordSong(EMPTY_PROGRESS, 'ode', result(97), right80, 5);
    expect(mergeProgress(a, b).songs.ode).toMatchObject({ plays: 2, lastAt: 5, best: { percent: 97 } });
    expect(mergeProgress(a, a)).toEqual(a);
  });

  it('слияние с пустым ничего не меняет', () => {
    const a = passLesson(EMPTY_PROGRESS, 'x', 1);
    expect(mergeProgress(EMPTY_PROGRESS, a)).toEqual(a);
    expect(mergeProgress(a, EMPTY_PROGRESS)).toEqual(a);
  });
});

describe('разбор', () => {
  it('сохранённое читается без изменений', () => {
    const p = recordSong(skipLesson(passLesson(EMPTY_PROGRESS, 'a', 1), 'b', 2), 'ode', result(84, 2), right80, 3);
    expect(parseProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it('мусор даёт пустой прогресс', () => {
    for (const raw of [null, undefined, 'x', 5, [], { lessons: [], songs: 'x' }]) expect(parseProgress(raw)).toEqual(EMPTY_PROGRESS);
  });

  it('испорченные записи отбрасываются, целые остаются', () => {
    const p = parseProgress({
      lessons: { ok: { mark: 'skipped', at: 4 }, bad: { mark: 'done', at: 4 }, noTime: { mark: 'passed' } },
      songs: { ok: { plays: 2, lastAt: 9, best: { percent: 80, stars: 2, mode: 'tempo', hands: 'both', speed: 100, at: 6 } }, bad: { plays: 1, best: { percent: 180 } } },
    });
    expect(Object.keys(p.lessons)).toEqual(['ok']);
    expect(Object.keys(p.songs)).toEqual(['ok']);
    expect(p.changedAt).toBe(9);
  });
});
