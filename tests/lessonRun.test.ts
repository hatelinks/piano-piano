import { describe, expect, it } from 'vitest';
import { exercise, explain, play } from '../src/core/course/build';
import { isComplete, isDraft, judgeTest, unplayedSteps } from '../src/core/course/run';
import type { Lesson } from '../src/core/course/types';

const base = { id: 'l', title: 'Урок', kind: 'notes', minutes: 5, teaches: { notes: [], skills: [] } } as const;
const lesson: Lesson = { ...base, steps: [explain('Текст', []), play('А', [], { id: 'a', bpm: 80, right: 'C4:4' }), play('Б', [], { id: 'b', bpm: 80, right: 'C4:4' })] };

describe('прохождение урока', () => {
  it('пройден, только когда открыт последний шаг и сыграны все упражнения', () => {
    expect(unplayedSteps(lesson, new Set(['b']))).toEqual([2]);
    expect(isComplete(lesson, new Set(['b']), 3)).toBe(false);
    expect(isComplete(lesson, new Set(['a', 'b']), 1)).toBe(false);
    expect(isComplete(lesson, new Set(['a', 'b']), 3)).toBe(true);
  });

  it('урок из одних объяснений пройден на последнем шаге, а ненаписанный никогда', () => {
    const intro: Lesson = { ...base, steps: [explain('1', []), explain('2', [])] };
    expect([1, 2].map((n) => isComplete(intro, new Set(), n))).toEqual([false, true]);
    const draft: Lesson = { ...base, steps: [] };
    expect(isDraft(draft)).toBe(true);
    expect(isComplete(draft, new Set(), 1)).toBe(false);
  });
});

it('тест: порог включён, одной рукой вместо двух не засчитан', () => {
  const test = { passPercent: 80, exercise: exercise({ id: 't', title: 'Т', bpm: 80, right: 'C4:4', left: 'G3:4' }) };
  expect(judgeTest(test, { percent: 80 }, 'both')).toBe('passed');
  expect(judgeTest(test, { percent: 79 }, 'both')).toBe('low');
  expect(judgeTest(test, { percent: 100 }, 'right')).toBe('hands');
});
