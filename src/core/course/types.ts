import type { Hands, Mode } from '../game/types';
import type { Hand, Song } from '../score/types';
import type { Finger, LessonAnimation } from './animations';

/** Что внутри урока: по нему выбирается значок. */
export type LessonKind = 'intro' | 'notes' | 'practice' | 'song';

/**
 * Приём игры. Что есть в песне, считает `usedIn` по её нотам, поэтому приём здесь тот, который видно в нотах:
 * длительности, пауза (никто не играет), руки по очереди, руки вместе, две ноты одной рукой сразу.
 */
export type Skill =
  | 'eighth' | 'quarter' | 'dotted-quarter' | 'half' | 'dotted-half' | 'whole'
  | 'rest' | 'turns' | 'together' | 'chord';

/** Клавиша, рука и палец: в курсе нота выучена именно так. */
export interface TaughtNote { hand: Hand; midi: number; finger: Finger }

/** Упражнение: обычная песня, играется тем же экраном и оценивается так же. */
export interface Exercise {
  song: Song;
  /** Какой рукой играть. */
  hands: Hands;
  /** Режим по умолчанию. Его можно поменять в настройках упражнения. */
  mode: Mode;
}

/** Объяснение: текст и, если нужно, анимация. */
export interface ExplainStep {
  type: 'explain';
  title: string;
  /** Абзацы. Ноты называем «До (C)». */
  text: readonly string[];
  animation?: LessonAnimation;
}

export interface ExerciseStep {
  type: 'exercise';
  title: string;
  /** Что сделать, одной-двумя фразами. */
  text: readonly string[];
  exercise: Exercise;
}

export type LessonStep = ExplainStep | ExerciseStep;

/** Тест по желанию: урок проходится и без него. */
export interface LessonTest {
  exercise: Exercise;
  /** С какого процента тест сдан, 0…100. */
  passPercent: number;
}

export interface Lesson {
  /** По нему хранится прогресс: после публикации не менять. */
  id: string;
  title: string;
  kind: LessonKind;
  /** Сколько минут занимает, 3…7. */
  minutes: number;
  /** Что урок добавляет к пройденному. По этому проверяется, что в итоговой пьесе нет лишнего. */
  teaches: { notes: readonly TaughtNote[]; skills: readonly Skill[] };
  /** По порядку. Пусто: урок ещё готовится. */
  steps: readonly LessonStep[];
  test?: LessonTest;
}

export interface Section {
  id: string;
  title: string;
  lessons: readonly Lesson[];
}

export interface Course {
  id: string;
  title: string;
  sections: readonly Section[];
}

export const lessonsOf = (course: Course): Lesson[] => course.sections.flatMap((s) => s.lessons);

export interface LessonPlace {
  lesson: Lesson;
  section: Section;
  previous: Lesson | null;
  next: Lesson | null;
}

/** Урок, его раздел и соседи по курсу. null: такого урока нет. */
export function findLesson(course: Course, id: string): LessonPlace | null {
  const all = lessonsOf(course);
  const i = all.findIndex((l) => l.id === id);
  const section = course.sections.find((s) => s.lessons.some((l) => l.id === id));
  return section ? { lesson: all[i]!, section, previous: all[i - 1] ?? null, next: all[i + 1] ?? null } : null;
}

/** Все упражнения урока по порядку, тест последним. */
export const exercisesOf = (lesson: Lesson): Exercise[] => [
  ...lesson.steps.flatMap((s) => (s.type === 'exercise' ? [s.exercise] : [])),
  ...(lesson.test ? [lesson.test.exercise] : []),
];
