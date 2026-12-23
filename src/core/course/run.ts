import type { GameResult, Hands } from '../game/types';
import type { Lesson, LessonTest } from './types';

/** Урок ещё пишется. */
export const isDraft = (lesson: Lesson): boolean => lesson.steps.length === 0;

/** Номера шагов (с 1) с упражнениями, которые ещё не сыграны до конца. played: id песен упражнений. */
export const unplayedSteps = (lesson: Lesson, played: ReadonlySet<string>): number[] =>
  lesson.steps.flatMap((s, i) => (s.type === 'exercise' && !played.has(s.exercise.song.id) ? [i + 1] : []));

/** Урок пройден, когда открыт последний шаг и сыграны все упражнения. С каким результатом, не важно. */
export const isComplete = (lesson: Lesson, played: ReadonlySet<string>, step: number): boolean =>
  !isDraft(lesson) && step >= lesson.steps.length && !unplayedSteps(lesson, played).length;

export type TestVerdict = 'passed' | 'low' | 'hands';

/** 'hands': играл не теми руками, которые нужны в тесте. */
export function judgeTest(test: LessonTest, result: Pick<GameResult, 'percent'>, hands: Hands): TestVerdict {
  if (hands !== test.exercise.hands) return 'hands';
  return result.percent >= test.passPercent ? 'passed' : 'low';
}
