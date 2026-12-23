import { useEffect, useMemo, useState } from 'react';
import type { LessonAnimation as Animation } from '../../../core/course/animations';
import { fingerKeys } from './fingerKeys';
import { fingerNumbers } from './fingerNumbers';
import { handShape } from './handShape';
import { handsTurns } from './handsTurns';
import { keyGroups } from './keyGroups';
import { posture } from './posture';
import { rhythm } from './rhythm';
import { FRAME_MS, STAGE_H, STAGE_W, stepMs, type Scene } from './scene';
import { useReducedMotion } from './usePose';
import './animations.css';

function sceneOf(animation: Animation): Scene {
  switch (animation.id) {
    case 'posture': return posture;
    case 'hand-shape': return handShape;
    case 'finger-numbers': return fingerNumbers(animation.hand);
    case 'finger-keys': return fingerKeys(animation.hand, animation.notes);
    case 'key-groups': return keyGroups;
    case 'rhythm': return rhythm(animation.pattern);
    case 'hands-turns': return handsTurns;
  }
}

/** Проходит один раз и останавливается. Чтобы начать другую с начала, дай другой key. */
export function LessonAnimation({ animation }: { animation: Animation }) {
  const scene = useMemo(() => sceneOf(animation), [animation]);
  const still = useReducedMotion();
  const [playing, setPlaying] = useState(!still);
  const [at, setAt] = useState({ step: 0, frame: still ? scene.steps[0]!.frames - 1 : 0 });
  const last = scene.steps.length - 1;
  const step = scene.steps[at.step]!;
  const finished = !playing && at.step === last;

  useEffect(() => {
    if (!playing) return;
    const moreFrames = at.frame < step.frames - 1;
    const frameMs = step.frameMs ?? FRAME_MS;
    const wait = moreFrames ? frameMs : stepMs(step) - (step.frames - 1) * frameMs;
    const id = setTimeout(() => {
      if (moreFrames) setAt({ step: at.step, frame: at.frame + 1 });
      else if (at.step < last) setAt({ step: at.step + 1, frame: 0 });
      else setPlaying(false);
    }, wait);
    return () => clearTimeout(id);
  }, [playing, at, step, last]);

  /** Листаем вручную: сразу главное положение шага, дальше само не идёт. */
  const go = (to: number) => {
    setPlaying(false);
    setAt({ step: to, frame: scene.steps[to]!.frames - 1 });
  };
  const toggle = () => {
    if (finished) setAt({ step: 0, frame: 0 });
    setPlaying(!playing);
  };

  return (
    <figure className="lesson-animation" data-animation={animation.id}>
      <svg viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} role="img" aria-label={scene.label}>
        {scene.draw(at.step, at.frame)}
        {step.verdict && <Verdict right={step.verdict === 'right'} />}
      </svg>
      <figcaption aria-live={playing ? 'off' : 'polite'}>{step.text}</figcaption>
      <div className="animation-controls">
        <button className="round" aria-label="Предыдущий шаг" disabled={at.step === 0} onClick={() => go(at.step - 1)}>‹</button>
        <button className="animation-play" onClick={toggle}>{playing ? 'Пауза' : finished ? 'Ещё раз' : 'Продолжить'}</button>
        <button className="round" aria-label="Следующий шаг" disabled={at.step === last} onClick={() => go(at.step + 1)}>›</button>
        <span className="muted">{at.step + 1} из {scene.steps.length}</span>
      </div>
    </figure>
  );
}

function Verdict({ right }: { right: boolean }) {
  return (
    <g className={right ? 'verdict-badge right' : 'verdict-badge wrong'}>
      <circle cx={48} cy={48} r={26} />
      <path d={right ? 'M36 49l9 9 16-19' : 'M38 38l20 20M58 38l-20 20'} />
      <text x={86} y={58}>{right ? 'Так' : 'Так не надо'}</text>
    </g>
  );
}
