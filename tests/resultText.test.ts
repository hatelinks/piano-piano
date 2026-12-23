import { describe, expect, it } from 'vitest';
import { barsPhrase, describeBar, plural, repeatSpeed, setupPhrase } from '../src/core/resultText';
import { DEFAULT_SETTINGS as DEFAULTS, type BarMistakes } from '../src/core/game/types';
import type { ScoreNote } from '../src/core/score/types';

const note = (midi: number): ScoreNote => ({ id: `n${midi}`, midi, beat: 0, beats: 1, hand: 'right', finger: 1 });

describe('слова на экране итога', () => {
  it('число и слово согласованы', () => {
    const word = (n: number) => plural(n, 'промах', 'промаха', 'промахов');
    expect([0, 1, 2, 5, 11, 12, 21, 24, 111].map(word)).toEqual([
      'промахов', 'промах', 'промаха', 'промахов', 'промахов', 'промахов', 'промах', 'промаха', 'промахов',
    ]);
  });

  it('перечисляет такты', () => {
    expect(barsPhrase([])).toBe('');
    expect(barsPhrase([4])).toBe('в такте 4');
    expect(barsPhrase([4, 7])).toBe('в тактах 4 и 7');
    expect(barsPhrase([7, 1, 4])).toBe('в тактах 1, 4 и 7');
  });

  it('длинный список тактов сокращает', () => {
    expect(barsPhrase([1, 2, 3, 4, 5, 6, 7])).toBe('в тактах 1, 2, 3, 4 и ещё 3');
  });

  it('объясняет, что случилось', () => {
    const wrong = (needed: number, played: number): BarMistakes => ({ bar: 1, missed: [], mistakes: [{ needed, played, kind: (played - needed) % 12 ? 'neighbour' : 'octave' }] });
    expect(describeBar(wrong(62, 64))).toBe('Нужна была Ре (D), прозвучала Ми (E)');
    expect(describeBar(wrong(60, 72))).toBe('Нужна была До (C) октавой ниже');
    expect(describeBar(wrong(72, 60))).toBe('Нужна была До (C) октавой выше');
    expect(describeBar({ bar: 1, missed: [note(60)], mistakes: [] })).toBe('Пропущена До (C)');
  });

  it('несколько ошибок в такте сокращает', () => {
    const mistakes = [{ needed: 62, played: 64, kind: 'neighbour' as const }];
    expect(describeBar({ bar: 1, missed: [note(60), note(64)], mistakes })).toBe('Нужна была Ре (D), прозвучала Ми (E), и ещё 2 ошибки');
  });

  it('повтор медленнее, но не ниже нижней границы', () => {
    expect([150, 100, 80, 60, 50].map(repeatSpeed)).toEqual([130, 80, 60, 50, 50]);
  });

  it('называет, как играли', () => {
    expect(setupPhrase({ ...DEFAULTS, mode: 'tempo' }, null, 100)).toBe('В темпе, правая рука, 80 ударов в минуту');
    expect(setupPhrase({ ...DEFAULTS, hands: 'both' }, { from: 3, to: 4 }, 100)).toBe('Жду тебя, обе руки, такты 3–4');
    expect(setupPhrase({ ...DEFAULTS, hands: 'left' }, { from: 3, to: 3 }, 100)).toBe('Жду тебя, левая рука, такт 3');
  });
});
