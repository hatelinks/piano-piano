import { useEffect, useRef, useState } from 'react';
import type { StepResult, TaskResult } from '../../core/check/report';
import type { CheckTask } from '../../core/check/tasks';
import { StepJudge, explain } from '../../core/grading/stepJudge';
import { nameBoth } from '../../core/pitch';
import { Keyboard, type KeyMark } from '../Keyboard';
import type { Input } from './useInput';

interface Props {
  task: CheckTask;
  range: { low: number; high: number };
  input: Input;
  onDone(r: TaskResult): void;
  onBack(): void;
}

export function TaskScreen({ task, range, input, onDone, onBack }: Props) {
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState<{ good: boolean; text: string } | null>(null);
  const [flash, setFlash] = useState<ReadonlyMap<number, KeyMark>>(new Map());
  // Ход задания храним вне состояния: быстрые нажатия приходят раньше перерисовки.
  const run = useRef({ index: 0, judge: newJudge(task, 0), pressed: [] as StepResult['pressed'], clean: true, steps: [] as StepResult[], over: false });
  const done = useRef(onDone);
  done.current = onDone;
  const { listen } = input;

  const finish = (skipped: boolean): void => {
    const r = run.current;
    if (r.over) return;
    r.over = true;
    done.current({ task: task.id, title: task.title, skipped, steps: r.steps });
  };

  useEffect(() => {
    listen((e) => {
      const r = run.current;
      const step = task.steps[r.index];
      if (!step || r.over) return;
      const verdict = r.judge.accept(e);
      if (e.off !== null) return;
      r.pressed.push({ midi: e.midi, velocity: e.velocity });
      let complete = verdict.state === 'correct';
      if (step.written) {
        // Здесь верный исход: ошибка замечена и названа именно нажатая клавиша.
        const caught = verdict.state === 'wrong' && verdict.mistake.played === step.play[0];
        r.clean &&= caught;
        complete = e.midi === step.play[0];
        setMessage(verdict.state === 'wrong' ? { good: caught, text: `Замечено: ${explain(verdict.mistake)}` } : { good: false, text: 'Ты нажал то, что в нотах. Нажми подсвеченную.' });
      } else if (verdict.state === 'wrong') {
        r.clean = false;
        setMessage({ good: false, text: explain(verdict.mistake) });
      } else if (complete) setMessage({ good: true, text: 'Верно' });
      setFlash(new Map([[e.midi, verdict.state === 'wrong' && !step.written ? 'bad' : 'good']]));
      if (!complete) return;
      r.steps.push({ step, pressed: r.pressed, ok: r.clean });
      r.index++;
      if (r.index >= task.steps.length) return finish(false);
      r.judge = newJudge(task, r.index);
      r.pressed = [];
      r.clean = true;
      setIndex(r.index);
    });
    return () => listen(null);
  }, [task, listen]);

  useEffect(() => {
    if (!flash.size) return;
    const t = setTimeout(() => setFlash(new Map()), 260);
    return () => clearTimeout(t);
  }, [flash]);

  const step = task.steps[index]!;
  const names = (list: readonly number[]): string => list.map(nameBoth).join(' + ');
  const marks = new Map<number, KeyMark>(step.play.map((m) => [m, 'now']));
  for (const [m, k] of flash) if (k === 'bad' || !marks.has(m)) marks.set(m, k);

  return (
    <main className="take">
      <header>
        <button className="round" onClick={onBack} aria-label="Назад к заданиям">←</button>
        <div><h1>{task.title}</h1><small>{index + 1} из {task.steps.length}</small></div>
        <button className="ghost" onClick={() => finish(true)}>Пропустить</button>
      </header>
      <div className="progress"><div style={{ width: `${(100 * index) / task.steps.length}%` }} /></div>
      <section className="stage">
        <p className="muted">{task.how}</p>
        {step.written && <p className="written">В нотах: {names(step.written)}</p>}
        <p className="cue now"><span>Нажми</span><strong>{names(step.play)}</strong></p>
        <p className={`verdict ${message ? (message.good ? 'good' : 'bad') : ''}`} role="status">{message ? `${message.good ? '✓' : '✕'} ${message.text}` : '\u00a0'}</p>
        <Keyboard from={range.low} to={range.high} marks={marks} left={new Set(step.left)} onPress={input.press} onRelease={input.release} />
      </section>
    </main>
  );
}

const newJudge = (task: CheckTask, i: number): StepJudge => new StepJudge(task.steps[i]!.written ?? task.steps[i]!.play);
