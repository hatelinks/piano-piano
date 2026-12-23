import { isDraft } from '../../core/course/run';
import type { LessonPlace } from '../../core/course/types';
import { routeHash } from '../../core/nav';
import { lessonMark } from '../../core/progress/progress';
import type { Progress } from '../../core/progress/types';
import { plural } from '../../core/resultText';
import { MARK } from '../menu/CoursesScreen';
import './lesson.css';

interface Props {
  place: LessonPlace;
  progress: Progress;
  played: ReadonlySet<string>;
  onSkip(id: string): void;
  onReset(id: string): void;
}

/** Начало урока: что внутри, пропуск и тест по желанию. Любой шаг открыт сразу. */
export function LessonScreen({ place, progress, played, onSkip, onReset }: Props) {
  const { lesson, section, previous, next } = place;
  const { id, minutes, steps, test } = lesson;
  const mark = lessonMark(progress, id);
  const draft = isDraft(lesson);
  return (
    <>
      <a className="back" href={routeHash({ at: 'courses' })}>← Все уроки</a>
      <div>
        <p className="muted">{section.title}{!draft && `, ${minutes} ${plural(minutes, 'минута', 'минуты', 'минут')}`}</p>
        <h1>{lesson.title}</h1>
      </div>
      <p role="status">{mark ? <strong className={`mark ${mark}`}>{mark === 'passed' ? '✓' : '»'} {MARK[mark]}</strong> : 'Ещё не пройден'}</p>
      {draft && <p>Этот урок ещё готовится.</p>}
      <div className="actions">
        {!draft && <a className="button primary" href={routeHash({ at: 'lesson', id, step: 1 })}>{mark === 'passed' ? 'Пройти ещё раз' : 'Начать урок'}</a>}
        {mark === null && <button onClick={() => onSkip(id)}>Пропустить урок</button>}
        {mark === 'skipped' && <button onClick={() => onReset(id)}>Убрать отметку «Пропущен»</button>}
      </div>
      {!draft && (
        <section className="panel" aria-labelledby="lesson-steps">
          <h2 id="lesson-steps">Что внутри</h2>
          <ol className="lesson-steps">
            {steps.map((s, i) => (
              <li key={s.title}>
                <a href={routeHash({ at: 'lesson', id, step: i + 1 })}>{s.title}</a>
                <span className="muted">{s.type === 'explain' ? 'объяснение' : played.has(s.exercise.song.id) ? '✓ сыграно' : 'упражнение'}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {test && (
        <section className="panel" aria-labelledby="lesson-test">
          <h2 id="lesson-test">Уже умеешь? Тест по желанию</h2>
          <p>Сыграй «{test.exercise.song.title}» с {test.passPercent}% верных нот, и урок засчитан. Без теста урок тоже можно пройти.</p>
          <div><a className="button" href={routeHash({ at: 'lesson', id, step: 'test' })}>Пройти тест</a></div>
        </section>
      )}
      <nav className="actions" aria-label="Соседние уроки">
        {previous && <a className="button" href={routeHash({ at: 'lesson', id: previous.id })}>← {previous.title}</a>}
        {next && <a className="button" href={routeHash({ at: 'lesson', id: next.id })}>{next.title} →</a>}
      </nav>
    </>
  );
}

export function NoLesson() {
  return <><a className="back" href={routeHash({ at: 'courses' })}>← Все уроки</a><h1>Такого урока нет</h1></>;
}
