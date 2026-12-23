import { firstCourse } from '../../core/course/firstCourse';
import { findLesson } from '../../core/course/types';
import { routeHash } from '../../core/nav';
import { lessonMark } from '../../core/progress/progress';
import type { Progress } from '../../core/progress/types';
import { MARK } from './CoursesScreen';

interface Props {
  id: string;
  progress: Progress;
  onSkip(id: string): void;
  onReset(id: string): void;
}

/** Страница урока. Сам урок появится на этапе 4, пропустить и вернуться можно уже сейчас. */
export function LessonScreen({ id, progress, onSkip, onReset }: Props) {
  const place = findLesson(firstCourse, id);
  if (!place) return <><a className="back" href={routeHash({ at: 'courses' })}>← Все уроки</a><h1>Такого урока нет</h1></>;
  const { lesson, section, previous, next } = place;
  const mark = lessonMark(progress, id);
  return (
    <>
      <a className="back" href={routeHash({ at: 'courses' })}>← Все уроки</a>
      <div>
        <p className="muted">{section.title}</p>
        <h1>{lesson.title}</h1>
      </div>
      <p role="status">{mark ? <strong className={`mark ${mark}`}>{mark === 'passed' ? '✓' : '»'} {MARK[mark]}</strong> : 'Ещё не пройден'}</p>
      <section className="panel">
        <p>Этот урок ещё готовится.</p>
        <div className="actions">
          {mark === null && <button onClick={() => onSkip(id)}>Пропустить урок</button>}
          {mark === 'skipped' && <button onClick={() => onReset(id)}>Убрать отметку «Пропущен»</button>}
        </div>
      </section>
      <nav className="actions" aria-label="Соседние уроки">
        {previous && <a className="button" href={routeHash({ at: 'lesson', id: previous.id })}>← {previous.title}</a>}
        {next && <a className="button" href={routeHash({ at: 'lesson', id: next.id })}>{next.title} →</a>}
      </nav>
    </>
  );
}
