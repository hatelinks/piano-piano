import type { ReactNode } from 'react';
import { firstCourse as course } from '../../core/course/firstCourse';
import { lessonsOf, type Lesson, type LessonKind, type Section } from '../../core/course/types';
import { routeHash } from '../../core/nav';
import { countLessons, lessonMark, nextLesson } from '../../core/progress/progress';
import type { Input } from '../check/useInput';
import { KeyboardStatus } from '../KeyboardStatus';
import type { LessonMark, Progress } from '../../core/progress/types';

export const MARK: Record<LessonMark, string> = { passed: 'Пройден', skipped: 'Пропущен' };

const KIND: Record<LessonKind, ReactNode> = {
  intro: <path d="M8 5.5v13l10-6.5z" className="fill" />,
  notes: <><path d="M10 17.5V4.5c1 3 5 3 5 7" /><ellipse cx="7.6" cy="17.5" rx="2.9" ry="2.2" className="fill" /></>,
  practice: <path d="M8.5 4h7l3.5 16H5zM7 14h10M12 14l5-8" />,
  song: <><path d="M9 17.5V6l10-2v11.5" /><ellipse cx="6.5" cy="17.5" rx="2.6" ry="2" className="fill" /><ellipse cx="16.5" cy="15.5" rx="2.6" ry="2" className="fill" /></>,
};

/** Курс по разделам: у каждого название, прогресс и лента кругов. */
export function CoursesScreen({ input, progress }: { input: Input; progress: Progress }) {
  const ids = lessonsOf(course).map((l) => l.id);
  // Пропущенные предлагаем, только когда новых уроков не осталось.
  const next = ids.find((id) => lessonMark(progress, id) === null) ?? nextLesson(progress, ids);
  return (
    <>
      <h1>Курсы</h1>
      <p><strong>{course.title}.</strong> Проходи по порядку или открой любой урок. Знакомый можно пропустить.</p>
      <KeyboardStatus input={input} />
      {course.sections.map((s) => <SectionRow key={s.id} section={s} progress={progress} next={next} />)}
    </>
  );
}

function SectionRow({ section, progress, next }: { section: Section; progress: Progress; next: string | null }) {
  const { passed, skipped, total } = countLessons(progress, section.lessons.map((l) => l.id));
  const title = `section-${section.id}`;
  return (
    <section className="shelf" aria-labelledby={title}>
      <header className="section-head">
        <h2 id={title}>{section.title}</h2>
        <div className="section-bar" aria-hidden><div className="passed" style={{ width: `${(passed / total) * 100}%` }} /><div className="skipped" style={{ width: `${(skipped / total) * 100}%` }} /></div>
        <span>Пройдено {passed} из {total}{skipped > 0 && `, пропущено ${skipped}`}</span>
      </header>
      <ul className="circles">
        {section.lessons.map((l) => <li key={l.id}><Circle lesson={l} mark={lessonMark(progress, l.id)} next={l.id === next} /></li>)}
      </ul>
    </section>
  );
}

function Circle({ lesson, mark, next }: { lesson: Lesson; mark: LessonMark | null; next: boolean }) {
  return (
    <a className={`circle ${mark ?? ''} ${next ? 'next' : ''} ${lesson.kind}`} href={routeHash({ at: 'lesson', id: lesson.id })}>
      <span className="disc">{lesson.title}
        <svg className="kind" viewBox="0 0 24 24" aria-hidden>{KIND[lesson.kind]}</svg>
      </span>
      <small>{mark && <b aria-hidden>{mark === 'passed' ? '✓ ' : '» '}</b>}{mark ? MARK[mark] : next ? 'Следующий' : ''}</small>
    </a>
  );
}
