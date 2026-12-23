import type { Hands, Mode } from '../game/types';

/** «Пройден» и «пропущен» это разные отметки. Нет записи: урок ещё не открывали. */
export type LessonMark = 'passed' | 'skipped';

export interface LessonProgress {
  mark: LessonMark;
  /** Когда поставлена отметка, мс с 1970 года. */
  at: number;
}

/** Лучший проход песни целиком и то, как он сыгран: правая рука на 50% и обе на 100% это разное. */
export interface SongBest {
  /** 0…100, целое. */
  percent: number;
  stars: 1 | 2 | 3;
  mode: Mode;
  hands: Hands;
  /** 50…100 */
  speed: number;
  at: number;
}

export interface SongProgress {
  /** Сколько раз песня сыграна целиком. */
  plays: number;
  /** Когда играли в последний раз. */
  lastAt: number;
  best: SongBest;
}

export interface Progress {
  /** По id урока. */
  lessons: Record<string, LessonProgress>;
  /** По id песни. */
  songs: Record<string, SongProgress>;
  /** Последнее изменение. null: прогресса ещё нет. */
  changedAt: number | null;
}

export const EMPTY_PROGRESS: Readonly<Progress> = { lessons: {}, songs: {}, changedAt: null };
