import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isComplete, judgeTest, unplayedSteps } from '../../core/course/run';
import type { Exercise, LessonPlace, LessonTest } from '../../core/course/types';
import type { GameResult, PlaySettings } from '../../core/game/types';
import { routeHash, type LessonStep, type Route } from '../../core/nav';
import type { LessonMark } from '../../core/progress/types';
import type { Input } from '../check/useInput';
import { KeyboardStatus } from '../KeyboardStatus';
import { Sheet } from '../menu/SheetScreen';
import { SongGame } from '../play/SongGame';
import { LessonAnimation } from './animations/LessonAnimation';
import './lesson.css';

interface Props {
  place: LessonPlace;
  step: LessonStep;
  input: Input;
  mark: LessonMark | null;
  played: ReadonlySet<string>;
  /** Упражнение сыграно до конца. */
  onPlayed(exercise: Exercise, result: GameResult, settings: PlaySettings): void;
  onPass(id: string): void;
  onSkip(id: string): void;
  go(to: Route): void;
}

/** Урок на весь экран, по одному шагу. Номер после последнего шага это итог урока. На каждый шаг нужен новый key. */
export function LessonPlayer(props: Props) {
  const { place: { lesson }, step, go } = props;
  const { id, steps } = lesson;
  const to = (n?: LessonStep) => go(n === undefined ? { at: 'lesson', id } : { at: 'lesson', id, step: n });
  if (step === 'test') return lesson.test ? <Test {...props} test={lesson.test} onLesson={() => to()} /> : <Finish {...props} />;
  const current = steps[step - 1];
  if (!current) return <Finish {...props} />;
  const back = () => to(step > 1 ? step - 1 : undefined);
  const next = () => to(step + 1);
  const page = { lesson: lesson.title, id, at: step, of: steps.length, title: current.title, text: current.text };
  if (current.type === 'explain') {
    return (
      <Page {...page} footer={<><button onClick={back}>Назад</button><button className="primary" onClick={next}>Дальше</button></>}>
        {current.animation && <LessonAnimation animation={current.animation} />}
      </Page>
    );
  }
  const { exercise } = current;
  const done = props.played.has(exercise.song.id);
  return (
    <Play exercise={exercise} input={props.input}
      onDone={(result, settings) => {
        props.onPlayed(exercise, result, settings);
        // Последний шаг это упражнение: урок пройден, даже если экран итога не открывали.
        if (props.mark !== 'passed' && isComplete(lesson, new Set(props.played).add(exercise.song.id), step)) props.onPass(id);
      }}
      next={() => ({ text: 'Дальше', go: next })}
      intro={(start) => (
        <Page {...page} footer={<><button onClick={back}>Назад</button><button onClick={next}>{done ? 'Дальше' : 'Пропустить'}</button>{start}</>}>
          <Preview exercise={exercise} names />
          <Ready input={props.input} />
          {done && <p className="ok">✓ Сыграно, можно повторить</p>}
        </Page>
      )} />
  );
}

/** Сначала задание с кнопкой, потом игра. Без нажатия на странице браузер не даёт звучать. */
function Play({ exercise, input, intro, onDone, next }: {
  exercise: Exercise;
  input: Input;
  intro(start: ReactNode): ReactNode;
  onDone(result: GameResult, settings: PlaySettings): void;
  next(result: GameResult, settings: PlaySettings, whole: boolean): { text: string; note?: string; go(): void };
}) {
  const [playing, setPlaying] = useState(false);
  const hint = useMemo(() => ({ hands: exercise.hands, mode: exercise.mode }), [exercise]);
  const start = async (): Promise<void> => {
    // Не подключилась: покажем почему, вторым нажатием можно играть на экране.
    if (input.midi || input.problem || (await input.connect())) setPlaying(true);
  };
  if (!playing) return intro(<button className="primary" onClick={() => void start()}>{input.problem ? 'Играть на экране' : 'Играть'}</button>);
  return <SongGame song={exercise.song} input={input} hint={hint} exit="К заданию" piece="exercise" onExit={() => setPlaying(false)} onDone={onDone} next={next} />;
}

/** Длинная пьеса вытеснила бы кнопки: её ноты есть в «Песнях». */
const PREVIEW_BARS = 8;
const Preview = ({ exercise: { song }, names }: { exercise: Exercise; names: boolean }) => (song.bars > PREVIEW_BARS ? null : <Sheet song={song} names={names} />);

/** Про клавиатуру говорим, только если её нет. */
const Ready = ({ input }: { input: Input }) => (input.midi?.devices.length ? null : <div className="lesson-keyboard"><KeyboardStatus input={input} /></div>);

function Test({ place: { lesson }, test, input, onPlayed, onPass, onLesson }: Props & { test: LessonTest; onLesson(): void }) {
  const { exercise, passPercent } = test;
  return (
    <Play exercise={exercise} input={input}
      onDone={(result, settings) => {
        onPlayed(exercise, result, settings);
        if (judgeTest(test, result, settings.hands) === 'passed') onPass(lesson.id);
      }}
      next={(result, settings, whole) => {
        if (!whole) return { text: 'К уроку', go: onLesson };
        const verdict = judgeTest(test, result, settings.hands);
        const note = verdict === 'passed' ? 'Тест сдан, урок пройден.'
          : verdict === 'low' ? `Для зачёта нужно ${passPercent}%. Можно сыграть ещё раз или пройти урок.`
          : 'В этом тесте нужны обе руки. Поменяй руку на паузе.';
        return { text: 'К уроку', note, go: onLesson };
      }}
      intro={(start) => (
        <Page lesson={lesson.title} id={lesson.id} title={`Тест: ${exercise.song.title}`}
          text={[`Сыграй до конца. Если верных нот будет ${passPercent}% или больше, урок засчитан.`, 'Тест можно повторять сколько угодно. Урок проходится и без него.']}
          footer={<><button onClick={onLesson}>К уроку</button>{start}</>}>
          <Preview exercise={exercise} names={false} />
          <Ready input={input} />
        </Page>
      )} />
  );
}

function Finish({ place: { lesson, next }, step, mark, played, onPass, onSkip, go }: Props) {
  const left = unplayedSteps(lesson, played);
  const complete = isComplete(lesson, played, step === 'test' ? 0 : step);
  useEffect(() => {
    if (complete && mark !== 'passed') onPass(lesson.id);
  }, [complete, mark, onPass, lesson.id]);
  const passed = complete || mark === 'passed';
  const courses = () => go({ at: 'courses' });
  return (
    <Page lesson={lesson.title} id={lesson.id} title={passed ? 'Урок пройден' : 'Почти всё'}
      text={passed ? [next ? `Дальше: «${next.title}».` : 'Это был последний урок курса.'] : ['Остались упражнения. Сыграй их, и урок будет пройден. Можно и пропустить.']}
      footer={<>
        <button onClick={courses}>Все уроки</button>
        {!passed && mark === null && <button onClick={() => {
          onSkip(lesson.id);
          courses();
        }}>Пропустить урок</button>}
        {passed && next && <button className="primary" onClick={() => go({ at: 'lesson', id: next.id })}>Следующий урок</button>}
      </>}>
      {passed ? <p className="lesson-done" aria-hidden>✓</p> : (
        <ul className="lesson-steps">
          {left.map((n) => <li key={n}><a href={routeHash({ at: 'lesson', id: lesson.id, step: n })}>{lesson.steps[n - 1]!.title}</a></li>)}
        </ul>
      )}
    </Page>
  );
}

interface PageProps {
  lesson: string;
  id: string;
  title: string;
  text: readonly string[];
  at?: number;
  of?: number;
  footer: ReactNode;
  children?: ReactNode;
}

/** «До (C)» не разрывается переносом. */
const whole = (text: string): string => text.replace(/ \(/g, '\u00a0(');

function Page({ lesson, id, title, text, at, of, footer, children }: PageProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Новый шаг: чтение с экрана и Tab начинаются с его заголовка.
  useEffect(() => heading.current?.focus(), []);
  return (
    <main className="lesson">
      <header>
        <a className="button lesson-close" href={routeHash({ at: 'lesson', id })} aria-label="Закрыть урок">✕</a>
        <strong>{lesson}</strong>
        {at !== undefined && of !== undefined && <>
          <div className="lesson-bar" aria-hidden><div style={{ width: `${(100 * at) / of}%` }} /></div>
          <span>Шаг {at} из {of}</span>
        </>}
      </header>
      <div className="lesson-body">
        <div className="lesson-text">
          <h1 ref={heading} tabIndex={-1}>{whole(title)}</h1>
          {text.map((p) => <p key={p}>{whole(p)}</p>)}
        </div>
        {children && <div className="lesson-side">{children}</div>}
      </div>
      <footer>{footer}</footer>
    </main>
  );
}
