/** Что внутри урока: по нему выбирается значок. */
export type LessonKind = 'intro' | 'notes' | 'practice' | 'song';

export interface Lesson {
  /** По нему хранится прогресс: после публикации не менять. */
  id: string;
  title: string;
  kind: LessonKind;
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
